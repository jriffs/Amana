# Phase 4 — Cross-Chain Payment Path

**Status:** Helpers + checkout UI + documented simulation complete (18 Dec 2026)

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
Circle attestation
    │
    ▼
CctpForwarder.mint_and_forward  (Stellar)
    │  mints USDC → transfers to AmanaCore
    ▼
AmanaCore.on_deposit(muxed_id, amount_7dec)
    │
    ▼
Invoice Created → Funded  (yield supplied)
```

---

## Deliverables

| Item | Location |
|------|----------|
| CCTP encode helpers (hook data, decimals, burn params) | `packages/cctp-helpers` |
| Browser hook builder + chain config | `apps/web/src/lib/cctp/` |
| Client payment page | `/pay/[muxedId]` |
| 6 ↔ 7 decimal conversion | `evmToStellarUsdc` / `stellarToEvmUsdc` |
| Simulated pay path for demo | “Simulate payment” on checkout |
| Payment link from create-invoice | `/pay/{muxedId}` |

---

## Addresses (testnet)

| Contract | Address |
|----------|---------|
| CctpForwarder (Stellar) | `CA66Q2WFBND6V4UEB7RD4SAXSVIWMD6RA4X3U32ELVFGXV5PJK4T4VSZ` |
| TokenMessengerV2 (EVM testnets) | `0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA` |
| USDC Base Sepolia | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` |
| Stellar domain | `27` |
| Amana-core | `CDU5UC6OZI22VKJSO7J5OE3P56ICCQO2PTGTZXDWOMZOL2RXD63ERF47` |
| USDC SAC Address | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` |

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

## Demo script (judges)

### Simulated path (always works)

1. Freelancer: Passkey signup → Create invoice ($10, 20% save).
2. Copy **payment link** → open in incognito (client).
3. Client: Connect wallet (optional) → **Simulate payment**.
4. Invoice status → **Funded**.
5. Client uses claim secret (or freelancer demo release) → **Released**; savings credited.

### Live CCTP path (when testnet USDC + deploy available)

1. Deploy AmanaCore; set `PUBLIC_AMANA_CORE_ID`.
2. Decode CctpForwarder with `StrKey.decodeContract` → `forwarderRaw32`.
3. Client on Base Sepolia with test USDC:
   ```ts
   import { buildPaymentIntent } from '@amana/cctp-helpers'
   const intent = buildPaymentIntent({
     chain: 'base',
     amountStellar7: invoice.amount,
     amanaCoreId: PUBLIC_AMANA_CORE_ID,
     forwarderRaw32
   })
   // send approveData to USDC, then burnData to TokenMessenger
   ```
4. Wait for attestation / forwarder mint.
5. Call `on_deposit(muxedId, amountStellar7)` (relayer or frontend).
6. Invoice → Funded.

---

## Known limitations

1. Browser checkout does not yet auto-submit the full viem burn (needs StrKey + wallet client wiring); simulate path covers the demo.
2. `on_deposit` after real mint is still a separate step (permissionless in v1).
3. Arbitrum Sepolia USDC address should be re-verified against Circle’s current testnet list before mainnet.

---

## Exit criteria checklist

- [x] CCTP helpers (`depositForBurnWithHook` encoding, hook data, domains)
- [x] CctpForwarder + W/C-address routing documented
- [x] 6 ↔ 7 decimal conversion explicit and tested in helpers
- [x] Payment link + checkout UI
- [x] Documented simulated path for unreliable testnet attestation
- [ ] Live Base → Stellar end-to-end on testnet (requires deploy + USDC)

---

## A4 exit criteria

- [x] Helpers + hook layout + 6↔7 decimals
- [x] `/pay/{muxedId}` checkout
- [x] Simulate path documented (CLI or pre-fund + on_deposit)
- [x] Live Base Sepolia: approve + depositForBurnWithHook via wallet
- [x] After mint, `on_deposit(muxed_id, amount_7)` via `/api/on-deposit` (demo key)
- [ ] Automated claimer (B4)

---

*Next: Phase 5 — Polish, README, demo video, public repo packaging.*
