import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

loadDotenv();

/** Turn "" / whitespace into undefined so optional() works */
const emptyToUndefined = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  STELLAR_RPC_URL: z.string().url(),
  STELLAR_NETWORK_PASSPHRASE: z.string().min(1),
  AMANA_CORE_ID: z.string().min(1),

  RELAYER_SECRET_KEY: z.preprocess(emptyToUndefined, z.string().optional()),

  // B2+: set this to your Supabase connection string
  DATABASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),

  CIRCLE_WEBHOOK_SECRET: z.preprocess(emptyToUndefined, z.string().optional()),
  ADMIN_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  USDC_SAC_ID: z.preprocess(emptyToUndefined, z.string().optional()),
  CLAIM_POLL_MS: z.coerce.number().int().positive().default(15_000),

  // B4 full claimer
  IRIS_API_URL: z
    .string()
    .url()
    .default('https://iris-api-sandbox.circle.com'), // mainnet: https://iris-api.circle.com
  CCTP_FORWARDER_ID: z
    .string()
    .min(1)
    .default('CA66Q2WFBND6V4UEB7RD4SAXSVIWMD6RA4X3U32ELVFGXV5PJK4T4VSZ'), // testnet
});

export type Config = z.infer<typeof envSchema>;

function loadConfig(): Config {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid environment configuration:');
    console.error(parsed.error.flatten().fieldErrors);
    process.exit(1);
  }
  return parsed.data;
}

export const config = loadConfig();