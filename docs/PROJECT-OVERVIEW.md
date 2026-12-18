# Amana — Project Overview

**Cross-Border Yield-Bearing Freelance Payroll & Escrow on Stellar**

**Version:** 0.1 (Architecture Freeze)  
**Date:** 18 December 2026  
**Hackathon:** Stellar Hacks: Full Orbit 2026 (Deadline: 29 Dec 2026 UTC)  
**Status:** Core architecture locked — ready for implementation

---

## 1. Vision

Amana (Hausa/Arabic/Swahili for *trust, reliability, safekeeping*) is a non-custodial, cross-border freelance invoicing, escrow, and automated payroll dApp built on Stellar.

It solves the three compounding problems faced by freelancers in emerging markets (especially Nigeria and across Africa) when working with international clients:

1. **High fees & slow rails** — Traditional platforms charge 3–10% + punitive FX spreads and take 2–5 business days.
2. **Web3 friction** — Seed phrases, gas fees (XLM), and chain fragmentation block mainstream freelancers, while clients hold USDC on EVM chains.
3. **Idle capital** — Escrow funds sit at 0% yield for weeks; freelancers lack simple automated USD savings tools.

Amana delivers:

- One-click cross-chain payment from any major EVM chain
- Biometric (Passkey) onboarding with **zero seed phrases** and **zero XLM** required
- Productive escrow that earns real yield while work is in progress
- Automated auto-save splits into persistent USD yield vaults
- Instant local off-ramp readiness via Stellar Anchors (SEP-24)

---

## 2. Core User Flow (Summary)

1. **Freelancer Onboarding**  
   Sign up with Face ID / Fingerprint → Smart Account created → ready in seconds.

2. **Invoice Creation**  
   Set amount + auto-save ratio (e.g. 80% liquid / 20% savings) → receive shareable payment link + claim secret.

3. **Client Payment**  
   Client opens link, connects MetaMask / Coinbase Wallet (Base, Arbitrum, Ethereum, etc.), pays in one click.  
   Funds bridge via Circle CCTP → land in the invoice’s unique Muxed Contract Address on Stellar.

4. **Yield-Generating Escrow**  
   Principal is automatically supplied to a yield vault (DeFindex primary). Escrow earns while the freelancer works.

5. **Release & Auto-Save**  
   Client releases (Passkey claim or one-time secret).  
   Contract redeems yield → splits by save ratio → liquid USDC to freelancer’s Passkey wallet + savings portion stays yielding.

6. **Withdraw & Off-Ramp**  
   Freelancer withdraws savings on demand and can cash out to NGN via Stellar Anchors.

---

## 3. Key Differentiators (“Edges”)

| Edge | Description |
|------|-------------|
| **Productive Escrow + Auto-Savings** | Locked milestone funds earn real APY. Freelancers can automate wealth-building via customizable payout splits. |
| **Single-Contract Infinite Invoicing** | One unified Soroban contract + Muxed Contract Addresses (`W…`) give every invoice a unique deposit surface without deploying new contracts. |
| **True Gasless + Seedless UX** | Passkey Smart Accounts + fee sponsorship. Freelancers never touch XLM or seed phrases. |
| **Native Cross-Chain** | Circle CCTP + CctpForwarder for seamless EVM → Stellar USDC movement. |

**Post-hackathon roadmap highlight:** Programmable milestone triggers (GitHub PR merge webhooks + AI deliverable verification) for automated release.

---

## 4. Architecture Summary

### Logical Layers

```
Client Layer (SvelteKit)
  ├── Freelancer Dashboard (Passkey auth)
  ├── Invoice Creator + Auto-Save UI
  ├── Payment Link / Checkout (EVM wallet)
  └── Yield + Savings views

Application / Orchestration
  ├── Stellar SDK + Smart Account Kit
  ├── CCTP helpers
  ├── Optional lightweight backend (relayer proxy, indexing)
  └── OpenZeppelin Relayer / Channels (gas sponsorship)

Smart Contract Layer — AmanaCore (single Soroban contract)
  ├── Invoice registry + state machine
  ├── Muxed deposit routing
  ├── Yield router (adapter pattern)
  ├── Auto-save split + freelancer savings balances
  └── Release / withdraw logic

External Protocols
  ├── DeFindex (primary yield) / Blend (fallback)
  ├── Stellar Asset Contract (USDC)
  ├── Circle CCTP + CctpForwarder
  ├── Passkey Smart Accounts (OpenZeppelin)
  └── Stellar Anchors (SEP-24) for NGN off-ramp
```

### Locked Technical Decisions

| Area | Decision |
|------|----------|
| **Invoice States** | `Created` → `Funded` → `Released` / `Cancelled` (no partial funding in v1) |
| **Who can release** | **Client only** (via Passkey claim **or** one-time claim secret) |
| **Cancel after Funded** | Disabled in v1 |
| **Deposit routing** | Muxed Contract Address (`W…`) per invoice + explicit `on_deposit` |
| **CCTP path** | Always via CctpForwarder; final recipient = W-address in hook data |
| **Yield primary** | DeFindex USDC vault |
| **Yield fallback** | Direct Blend Fixed pool |
| **Abstraction** | `YieldAdapter` trait (supply / redeem / balance) |
| **Passkey stack** | **Smart Account Kit** (OpenZeppelin audited contracts) |
| **Gas sponsorship** | OpenZeppelin Relayer + Channels plugin |
| **Auth model** | Freelancer = Passkey Smart Account; Client release via dual path |

---

## 5. Technology Stack

| Layer | Choice |
|-------|--------|
| Smart Contracts | Rust + Soroban SDK |
| Frontend | SvelteKit + TypeScript |
| Smart Wallets / Auth | Smart Account Kit (OpenZeppelin) |
| Fee Sponsorship | OpenZeppelin Relayer + Channels |
| Cross-Chain | Circle CCTP + CctpForwarder |
| Yield | DeFindex (primary), Blend (secondary) |
| Indexing / Relayer | Lightweight custom + optional Mercury |
| Local Off-Ramp | Stellar Anchors (SEP-24) |
| Package Manager / Tooling | pnpm, stellar-cli, etc. |

---

## 6. Hackathon Alignment

Amana directly addresses multiple official Stellar Full Orbit 2026 capabilities in one cohesive product:

- Deposit from any chain (Circle CCTP)
- No seed phrase, no fees (Passkey Smart Accounts + fee sponsorship)
- Yield router (automated escrow & savings via DeFindex/Blend)
- One contract, many deposit addresses (Muxed Contract Addresses)

**Submission requirements readiness:** Public open-source repo, testnet/mainnet deployment, clear run instructions, demo video.

---

## 7. Suggested Repository Structure

```
amana/
├── contracts/
│   ├── amana-core/          # Single main Soroban contract
│   └── yield-adapters/      # DeFindex + Blend adapters (or mocks)
├── packages/
│   ├── sdk/                 # TypeScript client SDK
│   └── cctp-helpers/        # EVM burn + Stellar receive helpers
├── apps/
│   ├── web/                 # SvelteKit frontend
│   └── relayer/             # Optional deposit claimer / OZ Relayer proxy
├── docs/
│   ├── PROJECT-OVERVIEW.md  # This file
│   ├── SDLC.md
│   ├── ARCHITECTURE.md
│   └── HACKATHON.md
└── ...
```

---

## 8. Current Status & Next Steps

**Completed (Architecture Phase):**
- Exact Invoice state machine + authorization matrix
- Muxed / deposit routing design
- Yield adapter choice
- Passkey stack + gas sponsorship plan

**Immediate Next:**
- Phase 2 — Minimal Viable Contract (Rust skeletons, storage layout, core functions)
- Frontend scaffolding + Passkey onboarding flow
- CCTP payment link path
- Testnet deployment + demo script

---

## 9. Team & Contact

Project designed and architected for Stellar Hacks: Full Orbit 2026.  
All core decisions frozen as of 18 December 2026.

---

*Amana — Trust, made productive.*
