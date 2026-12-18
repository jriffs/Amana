/**
 * Amana CCTP helpers — EVM → Stellar USDC via Circle CCTP + CctpForwarder.
 *
 * Locked path (PROJECT-OVERVIEW):
 *   depositForBurnWithHook → mintRecipient = CctpForwarder
 *   destinationCaller    = CctpForwarder
 *   hookData             = Stellar forwardRecipient (AmanaCore C-address or muxed)
 *   → on_deposit(muxed_id, amount) credits the invoice
 *
 * Decimals: EVM USDC = 6, Stellar USDC = 7. Convert explicitly at boundaries.
 */

import {
  encodeFunctionData,
  type Address,
  type Hex,
  concat,
  pad,
  toHex,
  stringToHex,
  getAddress
} from 'viem';

// ---------------------------------------------------------------------------
// Domains & addresses (testnet defaults)
// ---------------------------------------------------------------------------

export const CCTP_DOMAIN = {
  ETHEREUM: 0,
  AVALANCHE: 1,
  OP: 2,
  ARBITRUM: 3,
  BASE: 6,
  POLYGON: 7,
  STELLAR: 27
} as const;

export type EvmSourceChain = 'base' | 'arbitrum' | 'ethereum' | 'op';

/** Testnet CctpForwarder on Stellar (domain 27) */
export const STELLAR_CCTP_FORWARDER_TESTNET =
  'CA66Q2WFBND6V4UEB7RD4SAXSVIWMD6RA4X3U32ELVFGXV5PJK4T4VSZ';

/** Mainnet CctpForwarder */
export const STELLAR_CCTP_FORWARDER_MAINNET =
  'CBZL2IH7F6BIDAA3WBNXYKIXSATJGMSW7K5P5MJ6STX5RXN47TZJDF5T';

/** TokenMessengerV2 (CCTP V2) — same CREATE2 address on many EVM testnets */
export const TOKEN_MESSENGER_V2_TESTNET =
  '0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA' as Address;

export const USDC_TESTNET: Record<EvmSourceChain, Address> = {
  base: '0x036CbD53842c5426634e7929541eC2318f3dCF7e', // Base Sepolia
  arbitrum: '0x75faf114eafb1BDbe2F0316DF08252Ce9babE3b6', // Arbitrum Sepolia (verify before prod)
  ethereum: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238', // Sepolia
  op: '0x5fd84259d66Cd46123540766Be93DFE6D43130D7' // OP Sepolia (verify)
};

export const CHAIN_ID_TESTNET: Record<EvmSourceChain, number> = {
  base: 84532,
  arbitrum: 421614,
  ethereum: 11155111,
  op: 11155420
};

export const DOMAIN_FOR_CHAIN: Record<EvmSourceChain, number> = {
  base: CCTP_DOMAIN.BASE,
  arbitrum: CCTP_DOMAIN.ARBITRUM,
  ethereum: CCTP_DOMAIN.ETHEREUM,
  op: CCTP_DOMAIN.OP
};

// ---------------------------------------------------------------------------
// Decimal conversion (6 ↔ 7)
// ---------------------------------------------------------------------------

/** EVM USDC (6 decimals) → Stellar USDC (7 decimals). Multiply by 10. */
export function evmToStellarUsdc(amount6: bigint): bigint {
  return amount6 * 10n;
}

/** Stellar USDC (7 decimals) → EVM USDC (6 decimals). Floor division by 10. */
export function stellarToEvmUsdc(amount7: bigint): bigint {
  return amount7 / 10n;
}

/** Format 6-decimal amount as human string */
export function formatUsdc6(amount: bigint): string {
  const s = amount.toString().padStart(7, '0');
  const whole = s.slice(0, -6) || '0';
  const frac = s.slice(-6).replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : whole;
}

/** Parse human decimal string to 6-decimal units */
export function parseUsdc6(input: string): bigint {
  const cleaned = input.trim().replace(/,/g, '');
  if (!cleaned) return 0n;
  const [w, f = ''] = cleaned.split('.');
  const frac = (f + '000000').slice(0, 6);
  return BigInt(w || '0') * 1_000_000n + BigInt(frac);
}

// ---------------------------------------------------------------------------
// Stellar address → bytes32 (for mintRecipient / destinationCaller)
// ---------------------------------------------------------------------------

/**
 * Decode a Stellar C-address (contract) to the 32-byte payload CCTP expects.
 * Uses the raw 32-byte contract ID from the strkey (without the version byte).
 *
 * For production, prefer @stellar/stellar-sdk StrKey.decodeContract.
 * This minimal decoder handles standard C-addresses when the SDK is available
 * in the consumer; otherwise pass pre-decoded bytes.
 */
export function stellarContractToBytes32(contractId: string): Hex {
  // Consumer should use:
  //   import { StrKey } from '@stellar/stellar-sdk'
  //   const raw = StrKey.decodeContract(contractId)
  //   return pad(toHex(raw), { size: 32 })
  //
  // Placeholder: require explicit bytes from the app layer when SDK is present.
  if (!contractId.startsWith('C') || contractId.length < 56) {
    throw new Error(`Invalid Stellar contract address: ${contractId}`);
  }
  // Return a marker — real apps must inject StrKey.decodeContract result
  throw new Error(
    'Use encodeMintRecipient(stellarSdk.StrKey.decodeContract(forwarderId)) from the app layer'
  );
}

/** Left-pad 32 raw bytes to Hex bytes32 */
export function encodeMintRecipient(raw32: Uint8Array): Hex {
  if (raw32.length !== 32) {
    throw new Error(`Expected 32 bytes, got ${raw32.length}`);
  }
  return pad(toHex(raw32), { size: 32 });
}

// ---------------------------------------------------------------------------
// Hook data (Stellar CctpForwarder format)
// ---------------------------------------------------------------------------

/**
 * Build hook data for CctpForwarder on Stellar.
 *
 * Layout (Circle docs):
 *   bytes 0-23:  magic — all zeros (Stellar-specific path)
 *   bytes 24-27: version = 0
 *   bytes 28-31: L = length of forwardRecipient strkey
 *   bytes 32..:  forwardRecipient as UTF-8 strkey (G…, C…, or M…)
 *
 * For Amana: forwardRecipient = AmanaCore C-address (funds land in the contract;
 * then on_deposit(muxed_id, amount) attributes them to the invoice).
 */
export function buildStellarForwarderHookData(forwardRecipientStrkey: string): Hex {
  const recipientBytes = new TextEncoder().encode(forwardRecipientStrkey);
  const magic = new Uint8Array(24); // zeros
  const version = new Uint8Array(4); // 0
  const len = new Uint8Array(4);
  // big-endian uint32 length
  const L = recipientBytes.length;
  len[0] = (L >>> 24) & 0xff;
  len[1] = (L >>> 16) & 0xff;
  len[2] = (L >>> 8) & 0xff;
  len[3] = L & 0xff;

  const out = new Uint8Array(24 + 4 + 4 + L);
  out.set(magic, 0);
  out.set(version, 24);
  out.set(len, 28);
  out.set(recipientBytes, 32);
  return toHex(out);
}

// ---------------------------------------------------------------------------
// depositForBurnWithHook calldata
// ---------------------------------------------------------------------------

/**
 * Minimal ABI for TokenMessengerV2.depositForBurnWithHook
 * (CCTP V2 — parameter order matches Circle docs).
 */
export const DEPOSIT_FOR_BURN_WITH_HOOK_ABI = [
  {
    name: 'depositForBurnWithHook',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'amount', type: 'uint256' },
      { name: 'destinationDomain', type: 'uint32' },
      { name: 'mintRecipient', type: 'bytes32' },
      { name: 'burnToken', type: 'address' },
      { name: 'destinationCaller', type: 'bytes32' },
      { name: 'maxFee', type: 'uint256' },
      { name: 'minFinalityThreshold', type: 'uint32' },
      { name: 'hookData', type: 'bytes' }
    ],
    outputs: [{ name: 'nonce', type: 'uint64' }]
  }
] as const;

export const ERC20_APPROVE_ABI = [
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' }
    ],
    outputs: [{ type: 'bool' }]
  }
] as const;

export type BurnParams = {
  /** Amount in EVM USDC (6 decimals) */
  amount6: bigint;
  /** Stellar CctpForwarder as bytes32 */
  forwarderBytes32: Hex;
  /** AmanaCore (or final recipient) C-address strkey for hook data */
  forwardRecipient: string;
  /** Source chain USDC address */
  usdc: Address;
  /** Max CCTP fee in 6-decimal units */
  maxFee6?: bigint;
  /** 1000 = fast, 2000 = standard */
  minFinalityThreshold?: number;
};

/**
 * Encode approve + depositForBurnWithHook calldata for a wallet client.
 * Caller submits two txs (or multicall): approve TokenMessenger, then burn.
 */
export function encodeBurnWithHook(params: BurnParams): {
  approveData: Hex;
  burnData: Hex;
  tokenMessenger: Address;
  usdc: Address;
  amount6: bigint;
  hookData: Hex;
} {
  const tokenMessenger = TOKEN_MESSENGER_V2_TESTNET;
  const maxFee = params.maxFee6 ?? 500n; // 0.0005 USDC default
  const minFinality = params.minFinalityThreshold ?? 2000;
  const hookData = buildStellarForwarderHookData(params.forwardRecipient);

  const approveData = encodeFunctionData({
    abi: ERC20_APPROVE_ABI,
    functionName: 'approve',
    args: [tokenMessenger, params.amount6]
  });

  const burnData = encodeFunctionData({
    abi: DEPOSIT_FOR_BURN_WITH_HOOK_ABI,
    functionName: 'depositForBurnWithHook',
    args: [
      params.amount6,
      CCTP_DOMAIN.STELLAR,
      params.forwarderBytes32,
      getAddress(params.usdc),
      params.forwarderBytes32, // destinationCaller = forwarder
      maxFee,
      minFinality,
      hookData
    ]
  });

  return {
    approveData,
    burnData,
    tokenMessenger,
    usdc: getAddress(params.usdc),
    amount6: params.amount6,
    hookData
  };
}

/**
 * High-level payment intent for the checkout UI.
 * Does not submit — returns everything the EVM wallet needs.
 */
export function buildPaymentIntent(opts: {
  chain: EvmSourceChain;
  /** Invoice amount in Stellar 7-decimal units */
  amountStellar7: bigint;
  /** AmanaCore contract C-address (receives USDC via forwarder) */
  amanaCoreId: string;
  /** Pre-decoded 32-byte CctpForwarder contract id */
  forwarderRaw32: Uint8Array;
  maxFee6?: bigint;
}) {
  const amount6 = stellarToEvmUsdc(opts.amountStellar7);
  if (amount6 <= 0n) {
    throw new Error('Amount too small after 7→6 decimal conversion');
  }
  const forwarderBytes32 = encodeMintRecipient(opts.forwarderRaw32);
  const usdc = USDC_TESTNET[opts.chain];
  const encoded = encodeBurnWithHook({
    amount6,
    forwarderBytes32,
    forwardRecipient: opts.amanaCoreId,
    usdc,
    maxFee6: opts.maxFee6
  });

  return {
    chain: opts.chain,
    chainId: CHAIN_ID_TESTNET[opts.chain],
    domain: DOMAIN_FOR_CHAIN[opts.chain],
    amount6,
    amountStellar7: opts.amountStellar7,
    amountHuman: formatUsdc6(amount6),
    usdc,
    tokenMessenger: encoded.tokenMessenger,
    approveData: encoded.approveData,
    burnData: encoded.burnData,
    hookData: encoded.hookData,
    destinationDomain: CCTP_DOMAIN.STELLAR,
    note: 'After burn + attestation, CctpForwarder mints and forwards to AmanaCore. Call on_deposit(muxedId, amountStellar7) to fund the invoice.'
  };
}
