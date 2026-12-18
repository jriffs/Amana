# Amana

**Cross-Border Yield-Bearing Freelance Payroll & Escrow on Stellar**

Hackathon: Stellar Hacks — Full Orbit 2026  
Status: **Phase 4 complete** (CCTP path + payment checkout)

---

## Layout

```
amana/
├── contracts/amana-core/     # Soroban happy-path (Phase 2)
├── packages/cctp-helpers/    # EVM burn encode, hook data, decimals
├── apps/web/                 # SvelteKit — Passkey, dashboard, /pay
└── docs/                     # ARCHITECTURE, PHASE-3, PHASE-4, SDLC
```

---

## Quick start

```bash
cd apps/web
cp .env.example .env
# PRIVATE_RELAYER_API_KEY from https://channels.openzeppelin.com/testnet/gen

pnpm install   # Node >= 22.12
pnpm dev
```

1. **Start with Passkey** → create invoice  
2. Open the **payment link** (`/pay/{muxedId}`)  
3. Client: **Simulate payment** (or live CCTP when deployed)  
4. Invoice → Funded → release with claim secret  

---

## Phase status

| Phase | Focus | Status |
|-------|--------|--------|
| 0–2 | Architecture + core contract | Done |
| 3 | Passkey + gasless dashboard | Done |
| 4 | CCTP payment path + checkout | **Done** |
| 5 | Polish & demo packaging | Next |

---

## CCTP (Phase 4)

- **Source:** Base Sepolia / Arbitrum Sepolia USDC (6 decimals)  
- **Path:** `depositForBurnWithHook` → CctpForwarder (domain 27) → AmanaCore  
- **Hook:** Stellar strkey of AmanaCore in Circle’s forwarder layout  
- **Credit:** `on_deposit(muxed_id, amount_7dec)`  
- **Helpers:** `packages/cctp-helpers`  
- **UI:** `/pay/[muxedId]` with simulate + technical path documented  

See `docs/PHASE-4.md` for addresses, hook layout, and the judge demo script.

---

*Amana — Trust, made productive.*
