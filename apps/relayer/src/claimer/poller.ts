import { eq, inArray, sql } from 'drizzle-orm';
import { config } from '../config.js';
import { getDb, schema } from '../db/client.js';
import { logger } from '../logger.js';
import { callOnDeposit, getInvoiceAmountByMuxed } from '../stellar/onDeposit.js';

let running = false;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Parse DB numeric / string into 7-decimal integer units (i128). */
function parseAmount7Units(v: unknown): bigint {
  const s = String(v ?? '').trim();
  if (!s) throw new Error('empty amount');

  // Pure integer or "123.0000000" → take integer part only (already in base units)
  if (/^\d+(\.0+)?$/.test(s)) {
    return BigInt(s.split('.')[0]!);
  }

  // Human decimal (e.g. "10.5") → 7-dec units
  const neg = s.startsWith('-');
  const body = neg ? s.slice(1) : s;
  const [w, f = ''] = body.split('.');
  const frac = (f + '0000000').slice(0, 7);
  const units = BigInt(w || '0') * 10_000_000n + BigInt(frac);
  return neg ? -units : units;
}

async function processOne(row: typeof schema.cctpTransfers.$inferSelect) {
  const db = getDb();
  const muxedId = row.muxedId;
  if (muxedId == null) throw new Error('missing muxedId');

  const muxed = BigInt(muxedId.toString());

  // Prefer on-chain invoice amount (avoids register/DB scaling bugs)
  let amount7: bigint;
  const onChain = await getInvoiceAmountByMuxed(muxed);
  if (onChain != null) {
    amount7 = onChain;
    if (row.amountStellar != null) {
      const registered = parseAmount7Units(row.amountStellar);
      if (registered !== onChain) {
        logger.warn(
          { registered: registered.toString(), onChain: onChain.toString(), muxed: muxed.toString() },
          'registered amount ≠ on-chain; using on-chain'
        );
      }
    }
  } else if (row.amountStellar != null) {
    amount7 = parseAmount7Units(row.amountStellar);
  } else {
    throw new Error('missing amount and invoice not found for muxed_id');
  }

  const txHash = await callOnDeposit(muxed, amount7);

  await db
    .update(schema.cctpTransfers)
    .set({
      status: 'claimed',
      onDepositTx: txHash,
      updatedAt: new Date(),
      lastError: null
    })
    .where(eq(schema.cctpTransfers.id, row.id));

  logger.info({ id: row.id.toString(), txHash, amount7: amount7.toString() }, 'CCTP claimed via on_deposit');
}

export async function claimOnce(): Promise<void> {
  if (!config.DATABASE_URL || !config.RELAYER_SECRET_KEY) return;
  const db = getDb();

  const rows = await db
    .select()
    .from(schema.cctpTransfers)
    .where(inArray(schema.cctpTransfers.status, ['pending', 'attested', 'forwarded']))
    .limit(10);

  for (const row of rows) {
    try {
      await db
        .update(schema.cctpTransfers)
        .set({
          attempts: sql`${schema.cctpTransfers.attempts} + 1`,
          updatedAt: new Date()
        })
        .where(eq(schema.cctpTransfers.id, row.id));

      await processOne(row);
    } catch (err: any) {
      logger.warn({ err: err?.message, id: row.id.toString() }, 'claim attempt failed');
      await db
        .update(schema.cctpTransfers)
        .set({
          lastError: String(err?.message || err),
          status: (row.attempts ?? 0) > 20 ? 'failed' : row.status,
          updatedAt: new Date()
        })
        .where(eq(schema.cctpTransfers.id, row.id));
    }
  }
}

export function startClaimer() {
  if (running) return;
  running = true;
  const ms = config.CLAIM_POLL_MS ?? 15_000;
  logger.info({ ms }, 'Starting CCTP claimer');

  const loop = async () => {
    if (!running) return;
    try {
      await claimOnce();
    } catch (err) {
      logger.error({ err }, 'claimer loop error');
    } finally {
      if (running) timer = setTimeout(loop, ms);
    }
  };
  void loop();
}

export function stopClaimer() {
  running = false;
  if (timer) clearTimeout(timer);
  timer = null;
}