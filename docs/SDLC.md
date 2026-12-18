# Amana — Software Development Life Cycle (SDLC)

**Project:** Amana — Cross-Border Yield-Bearing Freelance Payroll & Escrow  
**Version:** 0.1  
**Date:** 18 December 2026  
**Context:** Stellar Hacks: Full Orbit 2026 + post-hackathon productization

This document defines the development process, phases, quality gates, and operating model for Amana from architecture freeze through hackathon submission and early production readiness.

---

## 1. Guiding Principles

1. **Architecture-first, then ship** — Core decisions are locked before significant implementation begins.
2. **Hackathon-scoped MVP** — Deliver a working, demoable product on testnet by the deadline. Nice-to-haves go to post-hackathon.
3. **Security by design** — Especially around deposits, release authorization, and yield positions.
4. **Single source of truth** — One Soroban contract owns invoice state, routing, and yield accounting.
5. **User never holds XLM or seed phrases** — Passkey + fee sponsorship is non-negotiable for the freelancer path.
6. **Observable & reversible** — Prefer explicit state transitions, events, and clear error paths.
7. **Adapter pattern for external protocols** — Yield, and later bridges/oracles, stay swappable.

---

## 2. High-Level Phases

| Phase | Name | Goal | Timebox (Hackathon) | Exit Criteria |
|-------|------|------|---------------------|---------------|
| 0 | Architecture Freeze | Lock state machine, routing, yield, auth | Done | All four decisions documented & agreed |
| 1 | Core Structure | Contract interfaces, storage, events | 1–2 days | Compilable skeletons + clear interfaces |
| 2 | Minimal Viable Contract | `create_invoice`, `on_deposit`, `release_*`, basic yield mock | 2–3 days | Happy-path flows work on testnet (simulated deposit OK) |
| 3 | Passkey + Gasless | Smart Account Kit + OZ Relayer integration | 1–2 days | Freelancer can create invoice with passkey, 0 XLM |
| 4 | Cross-Chain Path | CCTP → CctpForwarder → `on_deposit` | 2 days | Real or simulated EVM payment credits invoice |
| 5 | Polish & Demo | Dashboard, yield display, payment link UX, docs, video | 2–3 days | Public repo, clear README, demo script, testnet addresses |
| 6 | Submission | Final packaging | Deadline day | Meets DoraHacks requirements |
| 7+ | Post-Hackathon | Mainnet hardening, real yield, off-ramp, automated triggers | Ongoing | Production readiness criteria |

---

## 3. Detailed Phase Breakdown

### Phase 0 — Architecture Freeze (Complete)

**Deliverables:**
- Exact Invoice state machine + authorization matrix
- Muxed / deposit routing design
- Yield adapter choice (DeFindex primary)
- Passkey stack + gas sponsorship plan
- `PROJECT-OVERVIEW.md` + this `SDLC.md`

**Gate:** All four decisions locked and written down. No major re-architecture expected during implementation.

---

### Phase 1 — Core Structure

**Focus:** Data layouts, interfaces, events, and module boundaries.

**Work items:**
- Define `Invoice`, `InvoiceStatus`, `SavingsBalance`, `YieldPosition` types
- Define storage keys and access patterns
- Sketch `YieldAdapter` trait + mock implementation
- Define all public contract functions and their authorization requirements
- Emit events for every state transition
- Set up contract project structure (`amana-core`, adapters)

**Exit criteria:**
- Compiles (even if bodies are `todo!()`)
- Clear Rust interfaces that match the locked design
- Basic unit-test scaffolding present

---

### Phase 2 — Minimal Viable Contract

**Focus:** Happy-path lifecycle on testnet with simulated or direct deposits.

**Core functions to implement:**
- `create_invoice` (generates claim hash, returns id + secret + W-address helper)
- `on_deposit` (credits, routes to yield mock/adapter, transitions to Funded)
- `claim_releaser` / `release_with_secret` / `release_milestone`
- `cancel_invoice` (Created only)
- `withdraw_savings`
- View helpers (`get_invoice`, `get_savings`, etc.)

**Yield:** Start with a mock adapter that simply holds USDC (or a testnet DeFindex/Blend if stable). Real adapter can follow.

**Exit criteria:**
- Full lifecycle (create → fund → release) works end-to-end on testnet
- Events are emitted correctly
- Authorization rules are enforced
- Free-balance / allocated accounting is correct

---

### Phase 3 — Passkey + Gasless UX

**Focus:** Freelancer never sees seed phrases or needs XLM.

**Work items:**
- Integrate Smart Account Kit (OpenZeppelin)
- Wire OpenZeppelin Relayer / Channels for fee sponsorship
- Onboarding flow: create / connect Passkey Smart Account
- All freelancer-facing contract calls go through sponsored path
- Basic dashboard showing invoices and savings

**Exit criteria:**
- New user can sign up with biometrics and create an invoice in < 60 seconds
- Zero XLM required in the user’s wallet

---

### Phase 4 — Cross-Chain Payment Path

**Focus:** The “wow” demo for judges.

**Work items:**
- CCTP helpers (EVM `depositForBurnWithHook`)
- Correct encoding of CctpForwarder + W-address in hook data
- Relayer or frontend-triggered `on_deposit` after mint+forward
- Payment link generation and checkout UI
- Handle 6 ↔ 7 decimal conversion cleanly

**Exit criteria:**
- Demo script shows payment from Base/Arbitrum testnet USDC landing in a Funded invoice
- Or a well-documented simulated path if testnet liquidity/attestation is unreliable

---

### Phase 5 — Polish & Demo Readiness

**Focus:** Make it judge-friendly and shareable.

**Work items:**
- Clean freelancer dashboard (invoices, yield estimate, savings)
- Client payment page (connect wallet → pay)
- Yield display (even if approximate)
- Comprehensive README + run instructions
- `HACKATHON.md` with demo script, deployed addresses, known limitations
- Short demo video (screen recording of full flow)
- Public GitHub repo with clear structure

**Exit criteria:**
- Anyone can clone, follow README, and run the core flow
- Demo video covers onboarding → invoice → (simulated/real) payment → release

---

### Phase 6 — Submission

- Final code freeze
- Tag release
- Submit on DoraHacks with all required materials
- Double-check open-source license, testnet addresses, and instructions

---

### Phase 7+ — Post-Hackathon Productization

Priority order (indicative):

1. Real DeFindex (or Blend) integration + accurate yield display
2. Mainnet deployment + monitoring
3. Stellar Anchor (SEP-24) off-ramp integration
4. Stronger deposit claim security (event proofs / restricted relayer)
5. Programmable triggers (GitHub webhooks, AI verification)
6. Multi-milestone invoices
7. Mobile-friendly / PWA improvements
8. Formal audits of AmanaCore + adapters

---

## 4. Development Practices

### Branching & Commits
- `main` — always deployable / demoable
- Short-lived feature branches
- Conventional commits preferred (`feat:`, `fix:`, `docs:`, `chore:`)

### Code Review
- At least one review for contract changes that touch authorization, deposits, or yield
- Prefer small, focused PRs during the hackathon

### Testing Strategy
- **Unit tests** for state machine transitions, authorization, and accounting math
- **Integration tests** against local/testnet Soroban RPC
- **Manual demo script** run before every significant push to `main`
- Mock yield adapter for fast iteration; real adapter behind a feature flag

### Security Checklist (Minimum)
- [ ] `on_deposit` cannot be used to inflate balances without real USDC arrival
- [ ] Claim secret is high-entropy and marked used after successful release
- [ ] Only the designated releaser (or secret holder) can release a Funded invoice
- [ ] Cancel only possible in `Created`
- [ ] No arbitrary external calls that could re-enter critically
- [ ] Decimal handling (6 vs 7) is explicit and tested

### Documentation
- Keep `PROJECT-OVERVIEW.md` and this `SDLC.md` updated when decisions change
- Contract interfaces documented in code and in `docs/ARCHITECTURE.md`
- README must allow a stranger to run the demo

---

## 5. Roles (Hackathon Team)

| Role | Responsibilities |
|------|------------------|
| Contract Lead | Soroban / Rust, state machine, adapters, security |
| Frontend / UX Lead | SvelteKit, Passkey flows, payment link, dashboard |
| Integration Lead | CCTP, Relayer, yield adapter wiring, testnet ops |
| Demo / Docs | Script, video, README, submission packaging |

One person may wear multiple hats. Decisions that affect locked architecture require explicit agreement.

---

## 6. Risk Register (Hackathon-Focused)

| Risk | Mitigation |
|------|------------|
| CCTP attestation / testnet flakiness | Have a fully simulated deposit path ready for demo |
| Yield protocol (DeFindex/Blend) testnet instability | Ship with mock adapter + real adapter behind flag |
| Passkey browser / device support gaps | Test on major browsers early; document supported environments |
| Time overrun on cross-chain path | Prioritize core contract + Passkey UX; treat full CCTP as stretch |
| Gas sponsorship service limits | Monitor OZ Channels quotas; have a fallback fee-bump account |

---

## 7. Definition of Done (Hackathon MVP)

A feature or the overall MVP is Done when:

- It implements the locked architecture (no silent deviations)
- Happy path works on testnet (or clearly documented simulation)
- Authorization and state transitions are enforced
- Events are emitted for key actions
- Basic error cases are handled gracefully
- README / demo script covers how to exercise it
- No known critical security holes in the implemented surface

---

## 8. Tools & Environment

- **Contracts:** Rust, Soroban SDK, stellar-cli
- **Frontend:** SvelteKit, TypeScript, Smart Account Kit
- **Sponsorship:** OpenZeppelin Relayer + Channels
- **Cross-chain:** Circle CCTP SDKs / helpers
- **Yield:** DeFindex SDK / contracts (primary)
- **Version control:** Git + GitHub
- **Communication:** (team preference)

---

## 9. Change Control

- Locked architectural decisions (state machine, release policy, deposit routing, yield primary, passkey stack) require explicit team agreement to change.
- Implementation details, UI, mock vs real adapters, and non-critical optimizations can evolve freely within a phase.
- Any change to locked decisions must be reflected in `PROJECT-OVERVIEW.md` and this document.

---

**Document Owner:** Amana Core Team  
**Last Updated:** 18 December 2026  

*Build with clarity. Ship with trust.*
