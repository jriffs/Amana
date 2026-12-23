/**
 * Optional local/demo seed. Does NOT run in production.
 * Usage: pnpm db:seed
 */
import { config as loadDotenv } from 'dotenv';
import { getDb, closeDb, schema } from './client.js';

loadDotenv();

async function main() {
  if (process.env.NODE_ENV === 'production') {
    console.error('Refusing to seed in production');
    process.exit(1);
  }

  const db = getDb();

  await db
    .insert(schema.invoices)
    .values({
      id: 1n,
      freelancer: 'GDEMOFREELANCERXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
      client: null,
      amount: '100.0000000',
      saveBps: 2000,
      status: 'Created',
      muxedId: 9001n,
      claimHash: null,
      description: 'Demo invoice (seed)',
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoNothing();

  await db
    .insert(schema.events)
    .values({
      invoiceId: 1n,
      type: 'inv_crt',
      payload: { source: 'seed' },
      txHash: null,
      ledger: null,
    })
    .onConflictDoNothing();

  await db
    .insert(schema.indexerState)
    .values({
      key: 'soroban_events',
      lastLedger: 0n,
      updatedAt: new Date(),
    })
    .onConflictDoNothing();

  console.log('Seed complete.');
  await closeDb();
}

main().catch(async (err) => {
  console.error(err);
  await closeDb();
  process.exit(1);
});