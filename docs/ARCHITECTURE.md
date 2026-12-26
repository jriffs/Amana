# AmanaCore Architecture

**Date:** 25 December 2026  
**Status:** Phase 2 contract + Phase 4/B4 live CCTP claimer path

---

## 1. Module Layout

```
contracts/
├── amana-core/          # Single main Soroban contract
│   └── src/
│       ├── lib.rs       # Contract entry points, helpers, errors
│       ├── types.rs     # Invoice, InvoiceStatus, SavingsBalance, …
│       ├── storage.rs   # DataKey enum + getters/setters
│       ├── events.rs    # All state-transition events
│       ├── yield_adapter.rs  # Trait + MockYieldAdapter (1:1 shares)
│       └── test.rs      # Full lifecycle + auth unit tests
└── yield-adapters/      # External adapter clients (DeFindex, Blend)
    └── src/lib.rs

apps/
├── web/                 # SvelteKit client (pay, release, Passkey app)
└── relayer/             # Indexer + CCTP claimer + status API

packages/
└── cctp-helpers/        # EVM burn encode, hook data, 6↔7 decimals
```

---

## 2. Invoice State Machine (Locked)

```
          create_invoice
Created ──────────────────► Funded ──────────────────► Released
   │                           ▲              ▲
   │ cancel_invoice            │ on_deposit   │ release_with_secret
   ▼                           │              │ claim_releaser
Cancelled                 (yield supplied)
```

- **No partial funding** in v1 (`amount` must match exactly).
- **Cancel only while Created**.
- **Release** only from Funded via:
  - `release_with_secret` — possession of the one-time secret is auth
  - `claim_releaser` — client Passkey `require_auth`, then immediate release

---

## 3. Public Functions & Authorization

| Function | Auth | Status Transition | Notes |
|----------|------|-------------------|-------|
| `initialize` | admin | — | Once |
| `create_invoice` | freelancer | → Created | Returns id + secret + muxed_id |
| `on_deposit` | anyone* | Created → Funded | Exact amount; supplies mock yield |
| `release_with_secret` | secret holder | Funded → Released | Marks secret used |
| `claim_releaser` | client | Funded → Released | Dual path; sets client if unset |
| `cancel_invoice` | freelancer | Created → Cancelled | |
| `withdraw_savings` | freelancer | — | Redeems from mock yield |
| `get_*` | none | — | Views |
| `set_paused` / `set_yield_adapter` | admin | — | |

\* In production, prefer relayer-only or proof-of-mint. Live path today: relayer calls `on_deposit` after CCTP forward.

---

## 4. Cross-chain deposit path (Phase 4 / B4)

```
EVM burn (depositForBurnWithHook)
    → POST /cctp/register (pending)
    → Iris attestation (attested)
    → CctpForwarder.mint_and_forward (forwarded)
    → AmanaCore.on_deposit (claimed / invoice Funded)
```

Client UX is **async**: `/pay/{muxedId}` becomes a settlement status page after burn; release is enabled only when the invoice is Funded. Details: `docs/PHASE-4.md`.

---

## 5. Accounting on Release

```
total = redeemed yield shares (1:1 with principal in mock)
savings = total * save_bps / 10_000
liquid  = total - savings
```

- Liquid is notionally paid to the freelancer (SAC transfer in production).
- Savings remains in the mock yield vault under the freelancer’s key.
- `withdraw_savings` redeems and clears the balance.

---

## 6. Storage Keys

| Key | Storage | Purpose |
|-----|---------|---------|
| `Config` | instance | USDC, adapter, next_id, admin, paused |
| `Invoice(u64)` | persistent | Full invoice record |
| `ClaimHash(BytesN<32>)` | persistent | secret hash → invoice_id |
| `MuxedToInvoice(u64)` | persistent | muxed_id → invoice_id |
| `Savings(Address)` | persistent | Freelancer savings balance |
| `InvoiceYield(u64)` | persistent | Yield position while Funded |
| `UsedSecret(BytesN<32>)` | persistent | Prevent claim-secret reuse |
| `ReleaserClaimed(u64)` | persistent | Client who claimed releaser role |
| `MockYieldKey::Balance(Address)` | persistent | Mock vault share balances |

---

## 7. Events

| Event topic | When |
|-------------|------|
| `inv_crt` | Invoice created |
| `inv_fnd` | Invoice funded |
| `inv_rel` | Invoice released (includes liquid + savings split) |
| `inv_cnl` | Invoice cancelled |
| `sav_wth` | Savings withdrawn |
| `yld_act` | Yield supply or redeem |

---

## 8. Yield Adapter (Phase 2)

`MockYieldAdapter` — in-contract, 1 share = 1 USDC (7 decimals).

- `supply(from, amount)` → credits `from` balance, returns shares
- `redeem(to, shares)` → debits balance, returns USDC amount
- `balance(owner)` → current shares

Production adapters (DeFindex primary, Blend fallback) implement the same
interface via the `yield-adapters` crate and are selected through
`Config.yield_adapter`.

---

## 9. Claim Secret Flow

1. `create_invoice` generates 32 random bytes (`env.prng()`).
2. Only `SHA-256(secret)` is stored (`claim_hash`).
3. Secret is returned **once** in `CreateInvoiceResult`.
4. `release_with_secret` re-hashes the provided secret, compares, marks used.
5. Reuse of the same secret always fails (`ClaimSecretUsed`).

---

## 10. Muxed Deposit Routing

- `muxed_id == invoice_id` in v1 (monotonic, unique).
- Off-chain: derive W-address from contract address + muxed_id.
- `on_deposit(muxed_id, amount)` looks up the invoice and credits it.
- Live funding is driven by the relayer claimer after CCTP forward, not by the browser waiting on Iris.

---

## 11. Phase 2 Exit Criteria Checklist

- [x] `create_invoice` — PRNG secret, hash, muxed allocation, events
- [x] `on_deposit` — status check, exact amount, yield supply, events
- [x] `release_with_secret` — hash verify, one-time use, split accounting
- [x] `claim_releaser` — client auth, optional client assignment, release
- [x] `cancel_invoice` — Created only, freelancer auth
- [x] `withdraw_savings` — principal check, redeem, clear on zero
- [x] Events emitted on every transition
- [x] Authorization rules enforced
- [x] Free / allocated accounting (liquid vs savings) correct
- [x] Unit tests cover happy path + major error cases
- [ ] Live testnet deployment hardening (ongoing with Phase 4/B4)

---

## 12. Known Limitations

1. **SAC transfers** — production path still evolving; claimer assumes USDC arrives on AmanaCore via CctpForwarder.
2. **Mock yield = 0 APY** — shares are 1:1 with principal. Swap adapter for DeFindex when testnet vault is stable.
3. **`on_deposit` is permissionless** — relayer performs the live call; on-chain auth should be tightened post-MVP.
4. **Toolchain** — source targets modern soroban-sdk; build needs Rust ≥ 1.84 + stellar-cli.

---

*See also: `docs/PHASE-4.md` (CCTP + claimer + async pay UX), `TECHNICAL-ROADMAP.md` (B4 complete).*
