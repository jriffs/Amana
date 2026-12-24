import { Hono } from 'hono';
import { logger as honoLogger } from 'hono/logger';
import { config } from './config.js';
import { logger } from './logger.js';
import { checkDb } from './db/client.js';
import { pollOnce } from './indexer/poller.js';
import { getDb, schema } from './db/client.js';
import { desc } from 'drizzle-orm';

const app = new Hono();

// Request logging (dev-friendly)
app.use('*', honoLogger());

// Allow JSON.stringify to serialize BigInt values as strings
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function () {
  return this.toString();
};

/**
 * GET /health
 * Exit criterion for B1 — must return 200 with basic service info.
 */
app.get('/health', async (c) => {
  const dbOk = config.DATABASE_URL ? await checkDb() : null;

  return c.json({
    status: dbOk === false ? 'degraded' : 'ok',
    service: 'amana-relayer',
    version: '0.1.0',
    env: config.NODE_ENV,
    stellar: {
      rpc: config.STELLAR_RPC_URL,
      network: config.STELLAR_NETWORK_PASSPHRASE,
      amanaCoreId: config.AMANA_CORE_ID,
    },
    hasRelayerKey: Boolean(config.RELAYER_SECRET_KEY),
    hasDatabaseUrl: Boolean(config.DATABASE_URL),
    database: dbOk === null ? 'not_configured' : dbOk ? 'up' : 'down',
    timestamp: new Date().toISOString(),
  });
});

app.post('/admin/indexer/tick', async (c) => {
  // optional: require ADMIN_API_KEY header
  if (config.ADMIN_API_KEY) {
    const key = c.req.header('x-admin-key');
    if (key !== config.ADMIN_API_KEY) return c.json({ error: 'unauthorized' }, 401);
  }
  await pollOnce();
  return c.json({ ok: true });
});

app.get('/admin/indexer/status', async (c) => {
  if (!config.DATABASE_URL) return c.json({ configured: false });
  const db = getDb();
  const state = await db.select().from(schema.indexerState);
  const recent = await db
    .select()
    .from(schema.events)
    .orderBy(desc(schema.events.id))
    .limit(10);
  return c.json({ configured: true, state, recentEvents: recent });
});

/**
 * Root — tiny landing so Render health checks / browsers don't 404.
 */
app.get('/', (c) => {
  return c.json({
    name: 'Amana Relayer',
    docs: 'See apps/relayer/README.md',
    health: '/health',
  });
});

// 404
app.notFound((c) => c.json({ error: 'not_found' }, 404));

// Error handler
app.onError((err, c) => {
  logger.error({ err }, 'Unhandled error');
  return c.json({ error: 'internal_error', message: err.message }, 500);
});

export { app };