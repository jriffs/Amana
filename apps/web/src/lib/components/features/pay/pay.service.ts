import type { InvoiceStatus } from '$lib/types';
import { sampleClaimSecret } from '$lib/fixtures/sample';
import { useLive } from '$lib/stellar/liveFlag';
import {
  getInvoice,
  getInvoiceIdByMuxed,
  releaseWithSecretOnChain,
  claimReleaserOnChain,
  getFreelancerAddress
} from '$lib/stellar/amanaClient';
import { mapContractInvoice, fromContractAmount } from '$lib/stellar/mapInvoice';

import {
  createWalletClient,
  createPublicClient,
  custom,
  http,
  formatUnits,
  type Address
} from 'viem';
import { baseSepolia } from 'viem/chains';
import { USDC_TESTNET, CHAIN_ID_TESTNET, type EvmSourceChain } from '@amana/cctp-helpers';
import { submitCctpBurn } from '$lib/cctp/livePay';
import { toContractAmount } from '$lib/stellar/mapInvoice';

export interface PublicInvoice {
  id: string;
  muxedId: string;
  amount: number;
  amount7: string;
  /** 0–100. Needed for the release confirmation ("X liquid · Y to savings"). */
  saveRatio: number;
  status: InvoiceStatus;
  freelancerName: string;
  description?: string;
}

/** Dev-only switches: ?mock=slow | error | invalid | paid | wrong-network | low-balance | pay-error | secret-error | unpaid */
export type PayMock =
  | 'slow'
  | 'error'
  | 'invalid'
  | 'paid'
  | 'wrong-network'
  | 'low-balance'
  | 'pay-error'
  | 'secret-error'
  | 'unpaid'
  | undefined;

export type InvoiceResult = { kind: 'ok'; invoice: PublicInvoice } | { kind: 'not-found' };
export class InvalidSecretError extends Error { }

export const NETWORK_LABELS: Record<string, string> = {
  base: 'Base',
  arbitrum: 'Arbitrum',
  ethereum: 'Ethereum'
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Normalize bindings InvoiceStatus → frontend string status */
function normalizeStatus(raw: unknown): InvoiceStatus {
  if (raw && typeof raw === 'object' && raw !== null && 'tag' in raw) {
    return (raw as { tag: InvoiceStatus }).tag;
  }
  if (typeof raw === 'number') {
    return (['Created', 'Funded', 'Released', 'Cancelled'] as const)[raw] ?? 'Created';
  }
  if (typeof raw === 'string' && (['Created', 'Funded', 'Released', 'Cancelled'] as const).includes(raw as InvoiceStatus)) {
    return raw as InvoiceStatus;
  }
  return 'Created';
}

function toPublicInvoice(
  raw: Awaited<ReturnType<typeof getInvoice>>,
  idFallback: string
): PublicInvoice {
  const mapped = mapContractInvoice(raw);

  // Bindings field is muxed_id (snake_case), not muxedId
  const muxed =
    (raw as { muxed_id?: bigint | number | string }).muxed_id ?? idFallback;

  const amountRaw = (raw as { amount?: bigint | number | string }).amount;
  const amount7 =
    typeof amountRaw === 'bigint'
      ? amountRaw.toString()
      : typeof amountRaw === 'number' || typeof amountRaw === 'string'
        ? String(amountRaw)
        : String(Math.round(mapped.amount * 10_000_000));

  return {
    id: mapped.id || idFallback,
    muxedId: String(muxed),
    amount: mapped.amount,
    amount7,
    saveRatio: mapped.saveRatio,
    status: normalizeStatus((raw as { status?: unknown }).status) || mapped.status,
    freelancerName:
      typeof (raw as { freelancer?: string }).freelancer === 'string'
        ? `${(raw as { freelancer: string }).freelancer.slice(0, 4)}…${(raw as { freelancer: string }).freelancer.slice(-4)}`
        : 'Freelancer',
    description: mapped.description
  };
}

/**
 * Resolve public invoice for /pay/[id].
 * `id` may be invoice id or muxed_id (payment links use muxed_id).
 */
export async function fetchPublicInvoice(
  id: string,
  mock: PayMock,
  intent: 'pay' | 'release'
): Promise<InvoiceResult> {
  if (!useLive() || mock) {
    await wait(mock === 'slow' ? 4000 : 700);
    if (mock === 'error') throw new Error('Invoice could not be loaded');
    if (mock === 'invalid') return { kind: 'not-found' };
    let status: InvoiceStatus = intent === 'release' ? 'Funded' : 'Created';
    if (mock === 'paid') status = intent === 'release' ? 'Released' : 'Funded';
    if (mock === 'unpaid' && intent === 'release') status = 'Created';
    return {
      kind: 'ok',
      invoice: {
        id,
        amount: 1000,
        muxedId: id,
        amount7: String(Math.round(10 * 10_000_000)), // match your mock amount
        saveRatio: 20,
        status,
        freelancerName: 'Adaeze Okafor',
        description: 'Brand identity — milestone 2'
      }
    };
  }

  try {
    const numeric = Number(id);
    if (!Number.isFinite(numeric) || numeric <= 0) return { kind: 'not-found' };

    // Try as invoice id first
    try {
      const raw = await getInvoice(numeric);
      return { kind: 'ok', invoice: toPublicInvoice(raw, id) };
    } catch {
      // Fall through — might be muxed_id
    }

    const invoiceId = await getInvoiceIdByMuxed(numeric);
    if (invoiceId == null) return { kind: 'not-found' };

    const raw = await getInvoice(invoiceId);
    return { kind: 'ok', invoice: toPublicInvoice(raw, String(invoiceId)) };
  } catch {
    return { kind: 'not-found' };
  }
}

const ERC20_BALANCE_ABI = [
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ type: 'uint256' }]
  }
] as const;

function chainFromNetwork(network: string): EvmSourceChain {
  if (network === 'arbitrum' || network === 'ethereum' || network === 'op') return network;
  return 'base';
}

export async function connectWallet(): Promise<{ address: string }> {
  if (typeof window === 'undefined' || !(window as any).ethereum) {
    throw new Error('No EVM wallet found');
  }
  const wallet = createWalletClient({
    chain: baseSepolia,
    transport: custom((window as any).ethereum)
  });
  const [address] = await wallet.requestAddresses();
  return { address };
}

export async function readWallet(
  address: string,
  network: string,
  mock: PayMock
): Promise<{ onNetwork: boolean; balance: number }> {
  if (mock === 'wrong-network') return { onNetwork: false, balance: 2500 };
  if (mock === 'low-balance') return { onNetwork: true, balance: 0.01 };

  const ethereum = (window as any).ethereum;
  if (!ethereum) return { onNetwork: false, balance: 0 };

  const chain = chainFromNetwork(network);
  const chainId = CHAIN_ID_TESTNET[chain];
  const publicClient = createPublicClient({
    chain: baseSepolia, // extend later for multi-chain
    transport: custom(ethereum)
  });

  const current = await publicClient.getChainId();
  const onNetwork = current === chainId;

  const bal = await publicClient.readContract({
    address: USDC_TESTNET[chain] as Address,
    abi: ERC20_BALANCE_ABI,
    functionName: 'balanceOf',
    args: [address as Address]
  });

  return {
    onNetwork,
    balance: Number(formatUnits(bal, 6))
  };
}

export async function switchWalletNetwork(): Promise<void> {
  const ethereum = (window as any).ethereum;
  if (!ethereum) throw new Error('No wallet');
  try {
    await ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: '0x14a34' }] // Base Sepolia 84532
    });
  } catch (e: any) {
    if (e?.code === 4902) {
      await ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: '0x14a34',
            chainName: 'Base Sepolia',
            nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
            rpcUrls: ['https://sepolia.base.org'],
            blockExplorerUrls: ['https://sepolia.basescan.org']
          }
        ]
      });
    } else {
      throw e;
    }
  }
}

/** Live CCTP burn. Returns burn tx hash for claimer registration. */
export async function sendPayment(
  invoice: PublicInvoice,
  network: string,
  mock: PayMock
): Promise<{ burnTx?: string; mode: 'live' | 'simulate' }> {
  if (mock === 'pay-error') throw new Error('Payment rejected');

  // Simulate path (button or ?mock) — no EVM burn
  if (mock || !useLive()) {
    return { mode: 'simulate' };
  }

  const amount7 = BigInt(invoice.amount7);
  const { burnTx } = await submitCctpBurn({
    amountStellar7: amount7,
    chain: chainFromNetwork(network)
  });
  return { burnTx, mode: 'live' };
}

/**
 * After sendPayment:
 * - simulate → transfer USDC + on_deposit via /api/on-deposit
 * - live → register pending with relayer (B4); optional short poll / force later
 */
export async function confirmPayment(
  invoice: PublicInvoice,
  sendResult: { burnTx?: string; mode: 'live' | 'simulate' }
): Promise<void> {
  if (sendResult.mode === 'simulate' || !sendResult.burnTx) {
    const res = await fetch('/api/on-deposit', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        muxedId: invoice.muxedId,
        amount7: invoice.amount7,
        skipTransfer: false
      })
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`on_deposit failed: ${t}`);
    }
    return;
  }

  // Live burn done — register with claimer via same-origin proxy
  const res = await fetch('/api/cctp/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      muxedId: invoice.muxedId,
      amountStellar: invoice.amount7,
      amountEvm: (BigInt(invoice.amount7) / 10n).toString(),
      sourceChain: 'base',
      burnTx: sendResult.burnTx
    })
  }).catch((e) => {
    console.warn('claimer register failed — use force-claim later', e);
    return null;
  });

  if (res && !res.ok) {
    const t = await res.text().catch(() => '');
    console.warn('claimer register non-OK', res.status, t);
  }

  // Demo convenience: poll invoice status a few times (claimer may be slow)
  for (let i = 0; i < 5; i++) {
    await new Promise((r) => setTimeout(r, 4000));
    try {
      const { getInvoiceIdByMuxed, getInvoice } = await import('$lib/stellar/amanaClient');
      const id = await getInvoiceIdByMuxed(BigInt(invoice.muxedId));
      if (id != null) {
        const inv = await getInvoice(id);
        const publicInv = toPublicInvoice(inv, String(id));
        if (publicInv.status === 'Funded' || publicInv.status === 'Released') return;
      }
    } catch {
      /* keep waiting */
    }
  }
  // Don't throw — UI can show "bridging…" and admin force-claim
}

export async function claimWithPasskey(): Promise<void> {
  // Used by UI before releaseFunds({ method: 'passkey' }); real auth is inside claimReleaserOnChain
  await getFreelancerAddress({ prompt: true });
}

export async function releaseFunds(
  id: string,
  how: { method: 'passkey' } | { method: 'secret'; secret: string },
  mock: PayMock
): Promise<void> {
  if (!useLive() || mock) {
    await wait(1100);
    if (
      how.method === 'secret' &&
      (mock === 'secret-error' || how.secret.trim() !== sampleClaimSecret)
    ) {
      throw new InvalidSecretError();
    }
    return;
  }

  const invoiceId = Number(id);
  if (!Number.isFinite(invoiceId) || invoiceId <= 0) {
    throw new Error('Invalid invoice id');
  }

  if (how.method === 'secret') {
    const secret = how.secret.trim();
    if (!secret) throw new InvalidSecretError();
    try {
      await releaseWithSecretOnChain(invoiceId, secret);
    } catch {
      throw new InvalidSecretError();
    }
    return;
  }

  // Passkey path: caller is the client smart account
  const client = await getFreelancerAddress({ prompt: true });
  await claimReleaserOnChain(invoiceId, client);
}