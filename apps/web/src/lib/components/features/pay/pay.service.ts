import type { InvoiceStatus } from '$lib/types';
import { sampleClaimSecret } from '$lib/fixtures/sample';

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
export type PayMock = 'slow' | 'error' | 'invalid' | 'paid' | 'wrong-network' | 'low-balance' | 'pay-error' | 'secret-error' | 'unpaid' | undefined;

export type InvoiceResult = { kind: 'ok'; invoice: PublicInvoice } | { kind: 'not-found' };
export class InvalidSecretError extends Error {}

export const NETWORK_LABELS: Record<string, string> = { base: 'Base', arbitrum: 'Arbitrum', ethereum: 'Ethereum' };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// TODO(chain): every function below is a mock. Swap for: AmanaCore invoice read, EIP-1193 / WalletConnect wallet,
// the USDC transfer + cross-chain bridge, and the release call (Passkey claim or one-time secret).
// Nothing outside this file knows how that works.

/** `intent` decides the mock status: paying needs Created, releasing needs Funded. */
export async function fetchPublicInvoice(id: string, mock: PayMock, intent: 'pay' | 'release'): Promise<InvoiceResult> {
  await wait(mock === 'slow' ? 4000 : 700);
  if (mock === 'error') throw new Error('Invoice could not be loaded');
  if (mock === 'invalid') return { kind: 'not-found' };
  let status: InvoiceStatus = intent === 'release' ? 'Funded' : 'Created';
  if (mock === 'paid') status = intent === 'release' ? 'Released' : 'Funded';
  if (mock === 'unpaid' && intent === 'release') status = 'Created';
  return { kind: 'ok', invoice: { id, amount: 1000, saveRatio: 20, status, freelancerName: 'Adaeze Okafor', description: 'Brand identity — milestone 2' } };
}

export async function connectWallet(): Promise<{ address: string }> {
  await wait(900);
  return { address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F' };
}

let switched = false;
export async function readWallet(_address: string, _network: string, mock: PayMock): Promise<{ onNetwork: boolean; balance: number }> {
  await wait(500);
  return { onNetwork: mock === 'wrong-network' ? switched : true, balance: mock === 'low-balance' ? 420 : 2500 };
}
export async function switchWalletNetwork(): Promise<void> { await wait(700); switched = true; }

/** Step 1: the wallet signs and sends. Step 2 (`confirmPayment`): funds are secured for the invoice. */
export async function sendPayment(_invoice: PublicInvoice, _network: string, mock: PayMock): Promise<void> {
  await wait(1200);
  if (mock === 'pay-error') throw new Error('Payment rejected');
}
export async function confirmPayment(): Promise<void> { await wait(3000); }

export async function claimWithPasskey(): Promise<void> { await wait(900); }
export async function releaseFunds(_id: string, how: { method: 'passkey' } | { method: 'secret'; secret: string }, mock: PayMock): Promise<void> {
  await wait(1100);
  if (how.method === 'secret' && (mock === 'secret-error' || how.secret.trim() !== sampleClaimSecret)) throw new InvalidSecretError();
}
