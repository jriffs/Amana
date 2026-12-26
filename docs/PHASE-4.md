# Phase 4 — Cross-Chain Payment Path

**Status:** Live CCTP path + automated claimer + async client status UX complete (25 Dec 2026)

---

## Flow (locked)

```
Client (Base / Arbitrum USDC)
    │
    │  approve + depositForBurnWithHook
    │  destinationDomain = 27 (Stellar)
    │  mintRecipient     = CctpForwarder
    │  destinationCaller = CctpForwarder
    │  hookData          = AmanaCore C-strkey (UTF-8)
    ▼
POST /cctp/register  →  cctp_transfers status = pending
    │
    │  (client leaves or stays on /pay/{muxedId} status UI)
    ▼
Relayer claimer (background)
    │
    pending  →  attested  →  forwarded  →  claimed
                  │              │            │
             Iris complete   CctpForwarder  on_deposit
             (GET /v2/messages) mint_and_forward  succeeds
    ▼
Invoice Created → Funded  (yield supplied)
    │
    ▼
Client returns to /pay/{muxedId} → Release milestone enabled
    → /pay/{muxedId}/release  (secret or Passkey)
```

Settlement is **asynchronous**. Attestation and Stellar mint can take several minutes; the client is never blocked in-tab for the full bridge.

---

## Deliverables

| Item | Location |
|------|----------|
| CCTP encode helpers (hook data, decimals, burn params) | `packages/cctp-helpers` |
| Browser burn (approve + depositForBurnWithHook) | `apps/web/src/lib/cctp/livePay.ts` |
| Client payment + status page | `/pay/[muxedId]` |
| Release milestone page | `/pay/[muxedId]/release` |
| 6 ↔ 7 decimal conversion | `evmToStellarUsdc` / `stellarToEvmUsdc` |
| Simulated pay path for demo | “Simulate payment” on checkout |
| Payment link from create-invoice | `/pay/{muxedId}` |
| Register burn with claimer | `POST /cctp/register` (relayer) + `apps/web` proxy |
| Automated claimer state machine | `apps/relayer/src/claimer/poller.ts` |
| Iris attestation client | `apps/relayer/src/cctp/iris.ts` |
| CctpForwarder `mint_and_forward` | `apps/relayer/src/stellar/mintAndForward.ts` |
| `on_deposit` invoker | `apps/relayer/src/stellar/onDeposit.ts` |
| Settlement status API | `GET /cctp/status/:muxedId` |
| Settlement stepper UI | `SettlementStatus.svelte` |
| Force-claim (demo escape hatch) | `POST /cctp/force-claim` |

---

## Addresses (testnet)

| Contract | Address |
|----------|---------|
| CctpForwarder (Stellar) | `CA66Q2WFBND6V4UEB7RD4SAXSVIWMD6RA4X3U32ELVFGXV5PJK4T4VSZ` |
| TokenMessengerV2 (EVM testnets) | `0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA` |
| USDC Base Sepolia | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` |
| Stellar domain | `27` |
| Base Sepolia domain | `6` |
| Amana-core | set via `AMANA_CORE_ID` / `PUBLIC_AMANA_CORE_ID` (env) |
| USDC SAC Address | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` |
| Iris (testnet) | `https://iris-api-sandbox.circle.com` |

---

## Hook data layout

```
[0..23]   magic = 24 zero bytes
[24..27]  version = 0 (uint32 BE)
[28..31]  L = length of strkey (uint32 BE)
[32..]    forwardRecipient = UTF-8 C-address of AmanaCore
```

Built by `buildStellarForwarderHookData` / `buildForwarderHookData`.

---

## Decimal rule

| Side | Decimals | Conversion |
|------|----------|------------|
| EVM USDC | 6 | — |
| Stellar USDC | 7 | ×10 when minting into Stellar; ÷10 when burning from Stellar |

Invoice amounts are stored as **7-decimal** i128 in AmanaCore. Checkout shows the **6-decimal** amount the client pays.

---

## Claimer state machine (B4)

Postgres table `cctp_transfers` tracks each live burn:

| Status | Meaning | Next action |
|--------|---------|-------------|
| `pending` | Burn registered; waiting on Circle | Poll Iris `GET /v2/messages/{sourceDomain}?transactionHash={burnTx}` |
| `attested` | Iris `status: complete`; message + attestation stored | Call `CctpForwarder.mint_and_forward(message, attestation)` |
| `forwarded` | USDC minted and transferred to AmanaCore | Call `AmanaCore.on_deposit(muxed_id, amount_7dec)` |
| `claimed` | Invoice funded on-chain | Done |
| `failed` | Attempts exhausted or hard error | Surface on status UI |

### Relayer endpoints

| Method | Path | Role |
|--------|------|------|
| `POST` | `/cctp/register` | After EVM burn — insert `pending` row (idempotent on `burn_tx`) |
| `GET` | `/cctp/status/:muxedId` | Status page poll — latest transfer + invoice mirror |
| `GET` | `/cctp/transfers/:id` | Debug single transfer row |
| `POST` | `/cctp/force-claim` | Admin/demo: skip bridge, call `on_deposit` |
| `POST` | `/admin/claimer/tick` | Run one claimer cycle immediately |

Config (see `apps/relayer/.env.example`): `IRIS_API_URL`, `CCTP_FORWARDER_ID`, `CLAIM_POLL_MS`, `RELAYER_SECRET_KEY`, `DATABASE_URL`, `AMANA_CORE_ID`.

### Soft failures

- Iris 404 / not complete → stay `pending` (not a hard error).
- `on_deposit` InsufficientBalance (#10) → stay `forwarded`, retry later.
- `mint_and_forward` already-used nonce → treat as forwarded and advance.

---

## Client UX (async settlement)

CCTP attestation is often multi-minute. The product does **not** keep the client on a blocking spinner until Funded.

### Journey

1. Client opens `/pay/{muxedId}` and pays (live burn or simulate).
2. **Simulate:** immediate Funded success → **Release milestone**.
3. **Live:** after burn + `POST /cctp/register`, the same URL switches to a **settlement stepper** (`SettlementStatus`).
4. Client may close the tab. Bookmark / “Copy status link” is the same `/pay/{muxedId}`.
5. On return, localStorage track (`amana:pay:{muxedId}`) and/or `GET /cctp/status/:muxedId` resume the stepper.
6. Poll ~every 8s while the page is open.
7. When invoice is **Funded**, **Release milestone** enables → `/pay/{muxedId}/release`.

### Stepper mapping

| Backend | UI step |
|---------|---------|
| Burn registered / `pending` | Payment sent |
| Iris `attested` | Bridging |
| `forwarded` | Arriving on Stellar |
| `claimed` + invoice `Funded` | Held safely |

Release remains gated on invoice status **Funded** (not merely `forwarded`).

### Key frontend pieces

| Piece | Path |
|-------|------|
| Pay store (settling + poll) | `apps/web/src/lib/components/features/pay/pay.svelte.ts` |
| Register + status helpers | `apps/web/src/lib/components/features/pay/pay.service.ts` |
| Stepper UI | `apps/web/src/lib/components/features/pay/SettlementStatus.svelte` |
| Status proxy | `apps/web/src/routes/api/cctp/status/[muxedId]/+server.ts` |
| Register proxy | `apps/web/src/routes/api/cctp/register/+server.ts` |

---

## Demo script (judges)

### Simulated path (always works)

1. Freelancer: Passkey signup → Create invoice ($10, 20% save).
2. Copy **payment link** → open in incognito (client).
3. Client: **Simulate payment**.
4. Invoice status → **Funded** immediately.
5. **Release milestone** (claim secret or Passkey) → **Released**; savings credited.

### Live CCTP path

1. Relayer running with `DATABASE_URL`, `RELAYER_SECRET_KEY`, `AMANA_CORE_ID`, `CCTP_FORWARDER_ID`, Iris URL.
2. Client on Base Sepolia with test USDC → connect wallet → pay on `/pay/{muxedId}`.
3. UI shows **Payment in progress** (stepper). Client can copy link and leave.
4. Claimer advances `pending → attested → forwarded → claimed` in the background.
5. Client returns (or stays) until **Held safely** → **Release milestone**.
6. If demo time is tight: `POST /cctp/force-claim` with admin key.

---

## Known limitations

1. Iris / testnet finality can still take many minutes; UX is built around leaving and returning.
2. `on_deposit` remains permissionless on-chain; production should tighten auth (relayer-only or proof of mint).
3. Claimer attempt counts can grow while waiting on Iris; soft pending misses should not be treated as hard failures.
4. Arbitrum Sepolia USDC address should be re-verified against Circle’s current testnet list before mainnet.
5. Indexer invoice mirror on `/cctp/status` depends on B3 indexer populating `invoices`; status UI also re-reads on-chain invoice status via the pay store when Funded.

---

## Exit criteria checklist

- [x] CCTP helpers (`depositForBurnWithHook` encoding, hook data, domains)
- [x] CctpForwarder + W/C-address routing documented
- [x] 6 ↔ 7 decimal conversion explicit and tested in helpers
- [x] Payment link + checkout UI
- [x] Documented simulated path for unreliable testnet attestation
- [x] Live Base Sepolia: approve + depositForBurnWithHook via wallet
- [x] Automated claimer: Iris → `mint_and_forward` → `on_deposit`
- [x] `cctp_transfers` state machine (`pending` → `attested` → `forwarded` → `claimed`)
- [x] Async client status on `/pay/{muxedId}` (no multi-minute block)
- [x] Release gated until invoice **Funded**
- [ ] Production hardening of `on_deposit` auth (Phase C)

---

## A4 / B4 exit criteria

- [x] Helpers + hook layout + 6↔7 decimals
- [x] `/pay/{muxedId}` checkout
- [x] Simulate path documented
- [x] Live burn via wallet
- [x] Automated claimer (B4)
- [x] Client async settlement UX

---

*Next: Phase 5 — Polish, README, demo video, public repo packaging.*
