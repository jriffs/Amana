# Amana

**Get paid for work, safely.** Amana holds the client's payment in escrow until the job is done, then pays the worker and saves part of it automatically.

*Amana* means trust and safekeeping in Hausa, Arabic and Swahili.

📄 **[Read the full product pitch (PDF)](docs/PRODUCT-PITCH.pdf)**

## The pitch

In Nigeria, paid work often runs on blind trust. Pay first and the worker may not deliver. Work first and the client may not pay. This hurts **freelancers** serving clients abroad, and **artisans** (plumbers, electricians, tailors, carpenters, painters) and the people who hire them.

With Amana, the worker sends an invoice, the client pays into escrow, the worker delivers, and the money is released with the client's secret or passkey or, if auto-release is switched on, by an AI-assisted policy after a review window. Release is [not yet restricted to the client](#limitations-and-planned-solutions).

**Vision: photo-proof for artisans** *(planned, not built yet)*. A plumber is hired to fix a broken sink. The client pays the invoice. Before starting, the plumber photographs the sink; after finishing, he photographs it again and submits both. If the client doesn't respond in time, AI compares the photos. If it is confident the job is done, the worker is paid. If not, the money stays in escrow for the client to decide.

## Stellar Full Orbit 2026 themes

How Amana maps to the hackathon's idea list.

| Idea | In Amana | State |
|---|---|---|
| **Deposit from any chain** | Clients pay with USDC from Base Sepolia or Arbitrum Sepolia; Circle CCTP and CctpForwarder bring it to the escrow contract | Built |
| **No seed phrase, no fees** | Passkey smart accounts with sponsored transactions | Built |
| **One contract, a million deposit addresses** | One contract serves every invoice, each with its own `muxed_id` for deposits. Native muxed contract addresses are not wired in yet | Partial |
| **Agent wallet with real limits** | The same principle applied to escrow: AI recommends, while opt-in, a confidence threshold and an optional amount cap limit what auto-release can do. No x402 or MPP | Related |
| **Yield router** | A yield adapter interface for DeFindex or Blend; today a funded testnet reserve pays demo yield, with no routing | Early groundwork |

## Features

| Feature | What it does |
|---|---|
| Invoices and payment links | Create an invoice and share one link |
| Escrow on Stellar | A Soroban contract holds the USDC until release |
| Passkey sign-in | Fingerprint or face, no seed phrase, sponsored fees |
| Cross-chain payment | Pay with USDC on Base Sepolia or Arbitrum Sepolia through Circle CCTP |
| Auto-save split | Choose how much of each payment goes to savings |
| Demo yield | About 5% APY from a funded testnet reserve (not real returns) |
| Milestones | Submit links and a delivery note; client accepts or rejects |
| AI review | Reads the note and public linked pages, gives a recommendation and confidence |
| Opt-in auto-release | After the review window, releases only if guardrails pass; otherwise the client decides |
| Dashboard | Invoices, balances, savings, activity and an auto-release timeline |

## Who it's for

- **Freelancers** (designers, developers, writers) paid by international clients.
- **Artisans** doing physical work for local customers *(vision)*.
- **Clients** who want to pay only for work that gets done.

## User flow

```mermaid
flowchart LR
  A[Worker creates invoice] --> B[Client pays into escrow]
  B --> C[Worker delivers]
  C --> D{Client responds?}
  D -- Releases --> E[Worker paid, savings split]
  D -- Rejects --> F[Funds stay in escrow]
  D -- No response, auto-release on --> G{AI and guardrails pass?}
  G -- Yes --> E
  G -- No --> F
```

## Business advantages

- **One product, two markets:** digital freelancers and local artisans share the same escrow flow.
- **Trust on both sides:** the worker sees the money is there; the client sees the terms before paying (client-only release is [planned](#limitations-and-planned-solutions)).
- **Reasons to return:** savings and a history of completed jobs.
- **Possible revenue** *(proposed, not implemented)*: a small release fee, a share of real yield, business plans.

## Limitations and planned solutions

Amana is a testnet hackathon project. **Do not use it with real money.** These are the gaps we know about and how we plan to close them.

### Trust and security

| Limitation today | Planned solution |
|---|---|
| **Release is not restricted to the client.** The worker's browser creates the claim secret, and when no client is set, `claim_releaser` accepts any passkey | The client registers a passkey before paying, stored on-chain as the only releaser. A separate on-chain auto-release function removes the need to share or store a secret |
| No refunds, expiry or disputes: paid funds can only go to the worker | Refunds for undelivered work, expiry dates and a dispute process with a neutral resolver |
| Milestone, policy, review and demo funding endpoints are not authenticated | Passkey-signed requests with per-role checks; remove demo helpers from production |
| Milestones and auto-release terms are stored and locked by our server, not the contract | Store a hash of the agreed terms on-chain, which the client accepts when paying |
| `on_deposit` can be called by anyone, so an unprocessed payment could be assigned to another invoice of the same amount | Restrict deposits to a verified path that ties each payment to its invoice |
| The relayer holds encrypted claim secrets when auto-release is on | Replace secret custody with the on-chain auto-release function above |
| No independent security audit | Audit the contract and server before mainnet |

### AI review

| Limitation today | Planned solution |
|---|---|
| Reads text only: no images, PDFs, private pages or script-rendered apps | Evidence uploads and image analysis |
| The worker controls the delivery note and linked pages, which could be written to sway the model | Store a snapshot of the evidence, give clients a clear contest step and keep auto-release amount limits |
| Model rate limits can delay reviews | A per-model cooldown with failover, and a job queue |

### Product

| Limitation today | Planned solution |
|---|---|
| Payment needs USDC; no Naira pay-in or cash-out | Licensed local on-ramp and off-ramp partners |
| No photo proof for artisans yet | In-app before and after capture with time and location checks |
| Yield is a funded demo reserve, and on-screen estimates assume it is funded | Integrate a real yield protocol with clear risk labels |
| One `muxed_id` per invoice, not native muxed addresses | Adopt muxed contract addresses |
| Redeploying the contract restarts invoice IDs and requires a clean database | Key stored records by contract ID as well as invoice ID |

## Technical details

### Layout

```
contracts/amana-core/    Soroban escrow, savings, yield reserve
contracts/yield-adapters/ External yield adapter stubs
apps/web/                SvelteKit app
apps/relayer/            Indexer, milestones, AI review, auto-release worker
packages/cctp-helpers/   EVM burn encoding and hook data
scripts/                 Testnet deploy and yield funding
docs/                    Design and phase documents
```

### Run it locally

Needs Node 22.12+, pnpm and PostgreSQL. From the repo root:

```bash
for d in apps/web/src/lib/stellar/bindings apps/web/src/lib/stellar/usdc-bindings; do
  (cd "$d" && pnpm install --ignore-workspace && pnpm run build)
done
(cd packages/cctp-helpers && pnpm install --ignore-workspace)

# Relayer: fill in .env first
(cd apps/relayer && cp .env.example .env && pnpm install && pnpm db:migrate && pnpm dev)

# Web, in a second terminal
cd apps/web && cp .env.example .env && pnpm install && pnpm dev
```

Set `PUBLIC_USE_LIVE_CONTRACT` in `apps/web/.env` (`false` for mock data). Auto-release also needs `CLAIM_SECRET_ENCRYPTION_KEY`, `PRIVATE_GEMINI_API_KEY` and `RELAYER_SECRET_KEY` in the relayer.

Tests: `cargo test` for contracts, `pnpm test` in `apps/relayer`.

### Payment path

`depositForBurnWithHook` on the EVM chain → Circle attestation → CctpForwarder on Stellar → `on_deposit(muxed_id, amount)` marks the invoice Funded.

### More reading

[Architecture](docs/ARCHITECTURE.md) · [Roadmap](docs/TECHNICAL-ROADMAP.md) · [CCTP](docs/PHASE-4.md) · [Demo yield](docs/YIELD-DEMO.md)
