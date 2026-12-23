import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { config } from '../config.js';
import * as schema from './schema.js';
import { logger } from '../logger.js';

let sql: ReturnType<typeof postgres> | null = null;
let db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDb() {
  if (!config.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set');
  }
  if (!db) {
    // prepare: false is friendlier with Supabase transaction pooler
    sql = postgres(config.DATABASE_URL, {
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
    });
    db = drizzle(sql, { schema });
    logger.info('Postgres client initialized');
  }
  return db;
}

export async function checkDb(): Promise<boolean> {
  if (!config.DATABASE_URL) return false;
  try {
    const client = getDb();
    await client.execute('select 1');
    return true;
  } catch (err) {
    logger.warn({ err }, 'Database health check failed');
    return false;
  }
}

export async function closeDb() {
  if (sql) {
    await sql.end({ timeout: 5 });
    sql = null;
    db = null;
  }
}

export type Db = ReturnType<typeof getDb>;
export { schema };