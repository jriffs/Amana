# AmanaCore Architecture

**Date:** 18 December 2026  
**Status:** Phase 2 (Minimal Viable Contract) — happy-path lifecycle implemented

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

\* Deposit-claim security (event proofs / restricted relayer) refined post-MVP.

---

## 4. Accounting on Release

```
total = redeemed yield shares (1:1 with principal in mock)
savings = total * save_bps / 10_000
liquid  = total - savings
```

- Liquid is notionally paid to the freelancer (SAC transfer in production).
- Savings remains in the mock yield vault under the freelancer’s key.
- `withdraw_savings` redeems and clears the balance.

---

## 5. Storage Keys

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

## 6. Events

| Event topic | When |
|-------------|------|
| `inv_crt` | Invoice created |
| `inv_fnd` | Invoice funded |
| `inv_rel` | Invoice released (includes liquid + savings split) |
| `inv_cnl` | Invoice cancelled |
| `sav_wth` | Savings withdrawn |
| `yld_act` | Yield supply or redeem |

---

## 7. Yield Adapter (Phase 2)

`MockYieldAdapter` — in-contract, 1 share = 1 USDC (7 decimals).

- `supply(from, amount)` → credits `from` balance, returns shares
- `redeem(to, shares)` → debits balance, returns USDC amount
- `balance(owner)` → current shares

Production adapters (DeFindex primary, Blend fallback) implement the same
interface via the `yield-adapters` crate and are selected through
`Config.yield_adapter`.

---

## 8. Claim Secret Flow

1. `create_invoice` generates 32 random bytes (`env.prng()`).
2. Only `SHA-256(secret)` is stored (`claim_hash`).
3. Secret is returned **once** in `CreateInvoiceResult`.
4. `release_with_secret` re-hashes the provided secret, compares, marks used.
5. Reuse of the same secret always fails (`ClaimSecretUsed`).

---

## 9. Muxed Deposit Routing

- `muxed_id == invoice_id` in v1 (monotonic, unique).
- Off-chain: derive W-address from contract address + muxed_id.
- `on_deposit(muxed_id, amount)` looks up the invoice and credits it.

---

## 10. Phase 2 Exit Criteria Checklist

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
- [ ] Live testnet deployment (requires proper Rust/stellar-cli toolchain)

---

## 11. Known Limitations (Phase 2)

1. **No real SAC transfers** — mock only tracks virtual balances. Wire
   `token::Client` transfers in Phase 3/4 once USDC SAC address is live.
2. **Mock yield = 0 APY** — shares are 1:1 with principal. Swap adapter
   for DeFindex when testnet vault is stable.
3. **`on_deposit` is permissionless** — anyone can call it with the right
   muxed_id + amount. Production should verify token arrival (balance
   delta or CCTP attestation) before crediting.
4. **Toolchain** — source targets modern soroban-sdk; build needs Rust
   ≥ 1.84 + stellar-cli.

---

*Next: Phase 3 — Passkey Smart Account Kit + OpenZeppelin Relayer gas sponsorship.*
