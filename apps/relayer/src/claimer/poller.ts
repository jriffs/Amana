import { eq, inArray, sql } from 'drizzle-orm';
import { config } from '../config.js';
import { getDb, schema } from '../db/client.js';
import { logger } from '../logger.js';
import { callOnDeposit } from '../stellar/onDeposit.js';

let running = false;
let timer: ReturnType<typeof setTimeout> | null = null;

async function processOne(row: typeof schema.cctpTransfers.$inferSelect) {
  const db = getDb();
  const muxedId = row.muxedId;
  const amount7 = row.amountStellar;
  if (muxedId == null || amount7 == null) {
    throw new Error('missing muxedId/amount');
  }

  // Optional: check Circle Iris attestation for burnTx
  // GET https://iris-api-sandbox.circle.com/v2/messages/6?transactionHash={burnTx}
  // For hackathon: try on_deposit; if InsufficientBalance, leave pending.

  const amount7Big = BigInt(amount7.toString().replace('.', '')); 
  // Prefer storing amount_stellar as integer string of 7-dec units in register API

  const txHash = await callOnDeposit(BigInt(muxedId.toString()), amount7Big);

  await db
    .update(schema.cctpTransfers)
    .set({
      status: 'claimed',
      onDepositTx: txHash,
      updatedAt: new Date(),
      lastError: null
    })
    .where(eq(schema.cctpTransfers.id, row.id));

  logger.info({ id: row.id.toString(), txHash }, 'CCTP claimed via on_deposit');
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