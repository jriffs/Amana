/**
 * Browser-side CCTP config for the payment checkout.
 * Mirrors packages/cctp-helpers with env overrides.
 */

export const STELLAR_DOMAIN = 27;

export const STELLAR_CCTP_FORWARDER =
  import.meta.env.PUBLIC_STELLAR_CCTP_FORWARDER ??
  'CA66Q2WFBND6V4UEB7RD4SAXSVIWMD6RA4X3U32ELVFGXV5PJK4T4VSZ';

export const TOKEN_MESSENGER_V2 =
  import.meta.env.PUBLIC_TOKEN_MESSENGER_V2 ??
  '0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA';

export type PayChain = 'base' | 'arbitrum';

export const PAY_CHAINS: {
  id: PayChain;
  label: string;
  chainId: number;
  domain: number;
  usdc: string;
  explorer: string;
}[] = [
  {
    id: 'base',
    label: 'Base Sepolia',
    chainId: 84532,
    domain: 6,
    usdc: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
    explorer: 'https://sepolia.basescan.org'
  },
  {
    id: 'arbitrum',
    label: 'Arbitrum Sepolia',
    chainId: 421614,
    domain: 3,
    usdc: '0x75faf114eafb1BDbe2F0316DF08252Ce9babE3b6',
    explorer: 'https://sepolia.arbiscan.io'
  }
];

/** 7-decimal (Stellar) → 6-decimal (EVM), floor */
export function toEvmAmount(stellar7: bigint): bigint {
  return stellar7 / 10n;
}

/** 6-decimal → 7-decimal */
export function toStellarAmount(evm6: bigint): bigint {
  return evm6 * 10n;
}

export function format6(amount: bigint): string {
  const s = amount.toString().padStart(7, '0');
  const whole = s.slice(0, -6) || '0';
  const frac = s.slice(-6).replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : whole;
}
