# Amana Relayer (`apps/relayer`)

Backend / relayer service for Amana (Phase B).

**Status (25 Dec 2026):** B1–B4 in place — health, Postgres, indexer scaffolding, **CCTP claimer** (Iris → `mint_and_forward` → `on_deposit`), status API for the client settlement page.

## Stack

- Node ≥ 22 + TypeScript
- Hono + `@hono/node-server`
- pino logging
- zod config validation
- Postgres via Supabase (`DATABASE_URL`)
- Stellar RPC via `@stellar/stellar-sdk`
- Deploy target: Render Web Service (or equivalent)

## CCTP claimer flow

```
POST /cctp/register  →  pending
         ↓
Iris attestation     →  attested
         ↓
mint_and_forward     →  forwarded
         ↓
on_deposit           →  claimed  (invoice Funded)
```

Client polls `GET /cctp/status/:muxedId` from `/pay/{muxedId}` (async UX — see `docs/PHASE-4.md`).

## Key routes

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/health` | Liveness + config flags |
| POST | `/cctp/register` | Register EVM burn (`pending`) |
| GET | `/cctp/status/:muxedId` | Settlement status for UI |
| GET | `/cctp/transfers/:id` | Debug one transfer |
| POST | `/cctp/force-claim` | Demo skip-bridge `on_deposit` |
| POST | `/admin/claimer/tick` | Run one claimer cycle |
| POST | `/admin/indexer/tick` | Run one indexer cycle |

## Local run

```bash
cd apps/relayer
cp .env.example .env
# Required for claimer: STELLAR_*, AMANA_CORE_ID, DATABASE_URL, RELAYER_SECRET_KEY
# Optional: IRIS_API_URL, CCTP_FORWARDER_ID, CLAIM_POLL_MS, ADMIN_API_KEY

pnpm install
pnpm db:migrate   # or db:push
pnpm dev          # http://localhost:3001
```

## Env highlights

| Variable | Role |
|----------|------|
| `STELLAR_RPC_URL` / `STELLAR_NETWORK_PASSPHRASE` | Soroban RPC |
| `AMANA_CORE_ID` | Invoice contract |
| `CCTP_FORWARDER_ID` | Stellar CctpForwarder |
| `IRIS_API_URL` | Circle attestation API (sandbox default) |
| `RELAYER_SECRET_KEY` | Signs `mint_and_forward` + `on_deposit` |
| `DATABASE_URL` | Supabase / Postgres |
| `CLAIM_POLL_MS` | Claimer loop interval (default 15000) |
| `ADMIN_API_KEY` | Protects force-claim / admin ticks |

## Related docs

- `docs/PHASE-4.md` — full CCTP + claimer + client settlement UX
- `docs/ARCHITECTURE.md` — contract + deposit path
- `TECHNICAL-ROADMAP.md` — Step B4 marked complete
