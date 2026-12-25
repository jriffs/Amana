import { eq, inArray, sql } from 'drizzle-orm';
import { config } from '../config.js';
import { getDb, schema } from '../db/client.js';
import { logger } from '../logger.js';
import { callOnDeposit, getInvoiceAmountByMuxed } from '../stellar/onDeposit.js';
import { callMintAndForward } from '../stellar/mintAndForward.js';
import { fetchAttestation, resolveSourceDomain } from '../cctp/iris.js';

let running = false;
let timer: ReturnType<typeof setTimeout> | null = null;

function parseAmount7Units(v: unknown): bigint {
  const s = String(v ?? '').trim();
  if (!s) throw new Error('empty amount');
  if (/^\d+(\.0+)?$/.test(s)) return BigInt(s.split('.')[0]!);
  const neg = s.startsWith('-');
  const body = neg ? s.slice(1) : s;
  const [w, f = ''] = body.split('.');
  const frac = (f + '0000000').slice(0, 7);
  const units = BigInt(w || '0') * 10_000_000n + BigInt(frac);
  return neg ? -units : units;
}

async function resolveAmount7(
  row: typeof schema.cctpTransfers.$inferSelect
): Promise<bigint> {
  const muxed = row.muxedId != null ? BigInt(row.muxedId.toString()) : null;
  if (muxed != null) {
    const onChain = await getInvoiceAmountByMuxed(muxed);
    if (onChain != null) return onChain;
  }
  if (row.amountStellar != null) return parseAmount7Units(row.amountStellar);
  throw new Error('missing amount and invoice not found for muxed_id');
}

/** pending → attested */
async function stepAttest(row: typeof schema.cctpTransfers.$inferSelect) {
  if (!row.burnTx) throw new Error('missing burn_tx');
  const domain = resolveSourceDomain(row.sourceChain, row.sourceDomain);
  const msg = await fetchAttestation(domain, row.burnTx);
  if (!msg) {
    // not ready — leave pending, no error
    return false;
  }

  const db = getDb();
  await db
    .update(schema.cctpTransfers)
    .set({
      status: 'attested',
      message: msg.message,
      attestation: msg.attestation,
      sourceDomain: domain,
      lastError: null,
      updatedAt: new Date(),
    })
    .where(eq(schema.cctpTransfers.id, row.id));

  logger.info({ id: row.id.toString(), domain }, 'CCTP attested (Iris complete)');
  return true;
}

/** attested → forwarded */
async function stepForward(row: typeof schema.cctpTransfers.$inferSelect) {
  if (!row.message || !row.attestation) {
    throw new Error('attested row missing message/attestation');
  }

  let forwardTx: string;
  try {
    forwardTx = await callMintAndForward(row.message, row.attestation);
  } catch (e: any) {
    const msg = String(e?.message || e);
    if (msg.startsWith('forward_already_done')) {
      forwardTx = row.forwardTx || 'already_done';
    } else {
      throw e;
    }
  }

  const db = getDb();
  await db
    .update(schema.cctpTransfers)
    .set({
      status: 'forwarded',
      forwardTx,
      lastError: null,
      updatedAt: new Date(),
    })
    .where(eq(schema.cctpTransfers.id, row.id));

  logger.info({ id: row.id.toString(), forwardTx }, 'CCTP forwarded (mint_and_forward)');
  return true;
}

/** forwarded → claimed */
async function stepClaim(row: typeof schema.cctpTransfers.$inferSelect) {
  if (row.muxedId == null) throw new Error('missing muxedId');
  const muxed = BigInt(row.muxedId.toString());
  const amount7 = await resolveAmount7(row);

  const txHash = await callOnDeposit(muxed, amount7);

  const db = getDb();
  await db
    .update(schema.cctpTransfers)
    .set({
      status: 'claimed',
      onDepositTx: txHash,
      lastError: null,
      updatedAt: new Date(),
    })
    .where(eq(schema.cctpTransfers.id, row.id));

  logger.info(
    { id: row.id.toString(), txHash, amount7: amount7.toString() },
    'CCTP claimed via on_deposit'
  );
  return true;
}

async function processOne(row: typeof schema.cctpTransfers.$inferSelect) {
  // Advance one step per tick (keeps retries simple and avoids long lockups)
  switch (row.status) {
    case 'pending':
      await stepAttest(row);
      break;
    case 'attested':
      await stepForward(row);
      break;
    case 'forwarded':
      await stepClaim(row);
      break;
    default:
      break;
  }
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
          updatedAt: new Date(),
        })
        .where(eq(schema.cctpTransfers.id, row.id));

      await processOne(row);
    } catch (err: any) {
      const message = String(err?.message || err);
      logger.warn({ err: message, id: row.id.toString(), status: row.status }, 'claim step failed');

      // InsufficientBalance on on_deposit: keep forwarded, retry later
      const soft =
        message.includes('pending_funds') ||
        message.includes('InsufficientBalance') ||
        message.includes('#10');

      await db
        .update(schema.cctpTransfers)
        .set({
          lastError: message,
          status: !soft && (row.attempts ?? 0) > 40 ? 'failed' : row.status,
          updatedAt: new Date(),
        })
        .where(eq(schema.cctpTransfers.id, row.id));
    }
  }
}

export function startClaimer() {
  if (running) return;
  running = true;
  const ms = config.CLAIM_POLL_MS ?? 15_000;
  logger.info({ ms }, 'Starting CCTP claimer (pending→attested→forwarded→claimed)');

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