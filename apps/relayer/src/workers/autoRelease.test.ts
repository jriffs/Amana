// Needs a throwaway migrated database: TEST_DATABASE_URL=... (skipped otherwise). It deletes all invoices.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const url = process.env.TEST_DATABASE_URL;

test('auto-release needs every milestone to pass', { skip: !url }, async () => {
  Object.assign(process.env, {
    DATABASE_URL: url, STELLAR_RPC_URL: 'https://x.test', STELLAR_NETWORK_PASSPHRASE: 'x', AMANA_CORE_ID: 'x',
    RELAYER_SECRET_KEY: 'x', CLAIM_SECRET_ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'),
  });
  const { getDb, schema } = await import('../db/client.js');
  const { autoReleaseOnce } = await import('./autoRelease.js');
  const { eq } = await import('drizzle-orm');
  const db = getDb();
  await db.delete(schema.invoices);

  let calls = 0;
  let releases = 0;
  let verdict = 'release';
  const deps: any = {
    assist: async (_db: unknown, { invoiceId, milestoneId }: any) => {
      calls++;
      const [run] = await db.insert(schema.aiReleaseRuns).values({
        invoiceId: BigInt(invoiceId), milestoneId: BigInt(milestoneId), promptVersion: 't',
        inputSnapshot: {}, guardrailResult: 'pending', createdAt: new Date(),
      }).returning();
      return { runId: run!.id.toString(), recommendation: verdict, confidence: 0.95 };
    },
    release: async () => { releases++; return 'tx'; },
    getSecret: async () => 'aa',
    markUsed: async () => {},
  };

  async function invoice(id: bigint) {
    await db.insert(schema.invoices).values({ id, freelancer: 'G', amount: '10', saveBps: 0, muxedId: id,
      status: 'Funded', autoReleaseEnabled: 1, reviewWindowHours: 0.2 } as any);
    await db.insert(schema.claimSecrets).values({ invoiceId: id, ciphertext: 'x', nonce: 'x' } as any);
  }
  const milestone = async (invoiceId: bigint, status: string) => (await db.insert(schema.milestones).values({
    invoiceId, title: 't', status, deliverableUrls: [], sortOrder: 0,
    submittedAt: status === 'pending' ? null : new Date(Date.now() - 3_600_000),
  } as any).returning())[0]!;

  await invoice(1n);
  await milestone(1n, 'submitted');
  const second = await milestone(1n, 'pending');
  await autoReleaseOnce(deps);
  assert.deepEqual([calls, releases], [0, 0], 'undelivered milestone blocks');

  await db.update(schema.milestones).set({ status: 'submitted', submittedAt: new Date(Date.now() - 3_600_000) })
    .where(eq(schema.milestones.id, second.id));
  await autoReleaseOnce(deps);
  assert.deepEqual([calls, releases], [1, 0], 'one pass is not enough');
  await autoReleaseOnce(deps);
  assert.deepEqual([calls, releases], [2, 1], 'all passed');

  await invoice(2n);
  await milestone(2n, 'submitted');
  await milestone(2n, 'submitted');
  verdict = 'hold';
  await autoReleaseOnce(deps);
  verdict = 'release';
  await autoReleaseOnce(deps);
  assert.deepEqual([calls, releases], [3, 1], 'one failure leaves it to the client');
  process.exit(0);
});
