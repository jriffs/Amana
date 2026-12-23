# Amana Relayer (`apps/relayer`)

Backend / relayer service for Amana (Phase B).

**B1 status:** Skeleton only — health endpoint, config validation, structured logging.  
No indexer, no CCTP claimer, no Postgres schema yet (those are B2–B4).

## Stack

- Node ≥ 22 + TypeScript
- Hono + `@hono/node-server`
- pino logging
- zod config validation
- Postgres via Supabase (`DATABASE_URL`) — wired in B2
- Deploy target: Render Web Service

## Local run

```bash
cd apps/relayer
cp .env.example .env
# Edit .env — at minimum STELLAR_* and AMANA_CORE_ID are required.
# DATABASE_URL and RELAYER_SECRET_KEY can stay empty for pure B1.

pnpm install   # or npm install
pnpm dev       # tsx watch → http://localhost:3001