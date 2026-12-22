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

export interface PublicInvoice {
  id: string;
  amount: number;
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
export class InvalidSecretError extends Error {}

export const NETWORK_LABELS: Record<string, string> = {
  base: 'Base',
  arbitrum: 'Arbitrum',
  ethereum: 'Ethereum'
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function toPublicInvoice(raw: Awaited<ReturnType<typeof getInvoice>>, idFallback: string): PublicInvoice {
  const mapped = mapContractInvoice(raw);
  return {
    id: mapped.id || idFallback,
    amount: mapped.amount,
    saveRatio: mapped.saveRatio,
    status: mapped.status,
    // Contract has no display name; short address is fine for A3
    freelancerName:
      typeof raw.freelancer === 'string'
        ? `${raw.freelancer.slice(0, 4)}…${raw.freelancer.slice(-4)}`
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

// --- Client wallet (EVM) still mocked for A3; live CCTP is A4 ---

export async function connectWallet(): Promise<{ address: string }> {
  await wait(900);
  return { address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F' };
}

let switched = false;
export async function readWallet(
  _address: string,
  _network: string,
  mock: PayMock
): Promise<{ onNetwork: boolean; balance: number }> {
  await wait(500);
  return {
    onNetwork: mock === 'wrong-network' ? switched : true,
    balance: mock === 'low-balance' ? 420 : 2500
  };
}
export async function switchWalletNetwork(): Promise<void> {
  await wait(700);
  switched = true;
}

/** Step 1: the wallet signs and sends. Step 2 (`confirmPayment`): funds are secured for the invoice. */
export async function sendPayment(
  _invoice: PublicInvoice,
  _network: string,
  mock: PayMock
): Promise<void> {
  await wait(1200);
  if (mock === 'pay-error') throw new Error('Payment rejected');
  // Live CCTP burn is A4 — keep mock for demo until then
}
export async function confirmPayment(): Promise<void> {
  await wait(3000);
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