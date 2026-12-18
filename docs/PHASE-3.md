# Phase 3 — Passkey + Gasless UX

**Status:** Scaffold complete (18 Dec 2026)  
**Exit criteria target:** New user signs up with biometrics and creates an invoice in &lt; 60s with zero XLM.

---

## What shipped

### 1. Smart Account Kit integration (`apps/web/src/lib/passkey.ts`)

- `SmartAccountKit` + `IndexedDBStorage`
- Testnet WASM hash / WebAuthn verifier from stellar-accounts v0.8.0
- Session restore, `createWallet`, `connectWallet({ prompt: true })`
- `relayerUrl` points at same-origin `/api/send` proxy

### 2. Fee sponsorship proxy (`apps/web/src/routes/api/send/+server.ts`)

- Server-side only; holds `PRIVATE_RELAYER_API_KEY`
- Forwards `{ func, auth }` or `{ xdr }` to OpenZeppelin Channels
- Key generation: https://channels.openzeppelin.com/testnet/gen

### 3. Onboarding flow (`/onboarding`)

- **Create account with Passkey** → deploy smart account (autoSubmit + autoFund on testnet)
- **I already have a Passkey** → connect with biometric prompt
- Redirects to Dashboard on success

### 4. Freelancer dashboard & invoice UX

| Route | Purpose |
|-------|---------|
| `/` | Marketing landing |
| `/onboarding` | Passkey create / connect |
| `/dashboard` | Summary cards + recent invoices |
| `/invoices` | Filterable list |
| `/invoices/create` | Amount + save ratio + description → claim secret + payment link |
| `/invoices/[id]` | Detail + demo fund/release controls |
| `/savings` | Savings balance view |

UI tokens follow `UI-DESIGN-SPEC.md` (teal primary, calm fintech).

### 5. Simulate mode

Until `PUBLIC_AMANA_CORE_ID` is set and bindings are generated, create / fund / release run against an in-memory simulator so the full UX can be demoed offline. Swap to live `invokeAmana` once the contract is deployed.

---

## Setup

```bash
cd apps/web
cp .env.example .env
# Paste PRIVATE_RELAYER_API_KEY from https://channels.openzeppelin.com/testnet/gen
# After deploying AmanaCore: PUBLIC_AMANA_CORE_ID=C...

pnpm install
pnpm dev
```

**Requirements:** Node ≥ 22.12, modern browser with WebAuthn.

---

## Auth model (locked)

| Actor | Auth |
|-------|------|
| Freelancer | Passkey Smart Account (`require_auth` on C-address) |
| Client release | One-time claim secret **or** Passkey `claim_releaser` |
| Fees | OpenZeppelin Channels (relayer) — user holds 0 XLM |

---

## Remaining before Phase 3 “Done”

1. Deploy AmanaCore to testnet → set `PUBLIC_AMANA_CORE_ID`
2. Generate TypeScript bindings (`stellar contract bindings typescript`)
3. Wire `create_invoice` / `withdraw_savings` through kit-signed sponsored submits
4. End-to-end: Passkey signup → create invoice on-chain in &lt; 60s
5. Harden logout (clear IndexedDB session)

---

## Next: Phase 4

CCTP payment path, payment link checkout (EVM wallet), `on_deposit` after mint+forward.
