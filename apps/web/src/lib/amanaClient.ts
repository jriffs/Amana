/**
 * Thin client for AmanaCore contract calls.
 *
 * Freelancer mutations are signed by the Passkey smart account and
 * submitted through the kit's relayer path (zero XLM for the user).
 *
 * Phase 3 focuses on the auth + sponsorship wiring. Full assembled
 * transaction building against AmanaCore will use generated bindings
 * once the contract is deployed (PUBLIC_AMANA_CORE_ID).
 */

import { Contract, rpc, TransactionBuilder, BASE_FEE, Networks, xdr, Address } from '@stellar/stellar-sdk';
import { getKit } from './passkey';
import { config } from './config';

export type InvoiceView = {
  id: number;
  freelancer: string;
  client: string;
  amount: bigint;
  saveBps: number;
  status: 'Created' | 'Funded' | 'Released' | 'Cancelled';
  muxedId: number;
  createdAt: number;
  fundedAt?: number;
  releasedAt?: number;
  description: string;
};

export type SavingsView = {
  freelancer: string;
  principal: bigint;
  shares: bigint;
  lastUpdated: number;
};

export type CreateInvoiceResult = {
  invoiceId: number;
  claimSecret: string; // hex
  muxedId: number;
};

function requireCoreId(): string {
  if (!config.amanaCoreId) {
    throw new Error(
      'PUBLIC_AMANA_CORE_ID is not set. Deploy AmanaCore and add the C-address to .env'
    );
  }
  return config.amanaCoreId;
}

/**
 * Build + sign + submit a host function via Smart Account Kit.
 * The kit attaches Passkey auth and routes through the relayer proxy.
 *
 * Until AmanaCore bindings are generated, this is the extension point:
 * assemble an invokeHostFunction op targeting AmanaCore, then hand it
 * to kit for auth + sponsored submit.
 */
export async function invokeAmana(
  fnName: string,
  args: xdr.ScVal[]
): Promise<{ hash: string }> {
  const coreId = requireCoreId();
  const kit = getKit();
  const contractId = kit.address; // connected smart account C-address
  if (!contractId) {
    throw new Error('Wallet not connected');
  }

  // Placeholder path: apps will use stellar-sdk Contract + kit signing helpers.
  // Smart Account Kit exposes transfer() and lower-level sign/submit;
  // for arbitrary contract calls we build AssembledTransaction-style flows.
  //
  // For Phase 3 demo without a live deploy, UI can run in "simulate" mode.
  void coreId;
  void fnName;
  void args;

  throw new Error(
    'AmanaCore live invoke requires PUBLIC_AMANA_CORE_ID + generated bindings. Use simulate mode in the UI for offline demo.'
  );
}

/** Format stroops (7 decimals) as USDC string */
export function formatUsdc(amount: bigint | number | string, decimals = 7): string {
  const n = typeof amount === 'bigint' ? amount : BigInt(amount);
  const neg = n < 0n;
  const abs = neg ? -n : n;
  const s = abs.toString().padStart(decimals + 1, '0');
  const whole = s.slice(0, -decimals) || '0';
  const frac = s.slice(-decimals).replace(/0+$/, '');
  const out = frac ? `${whole}.${frac}` : whole;
  return neg ? `-${out}` : out;
}

/** Parse a decimal USDC string to stroops (7 decimals) */
export function parseUsdc(input: string, decimals = 7): bigint {
  const cleaned = input.trim().replace(/,/g, '');
  if (!cleaned || cleaned === '.') return 0n;
  const [w, f = ''] = cleaned.split('.');
  const frac = (f + '0'.repeat(decimals)).slice(0, decimals);
  return BigInt(w || '0') * 10n ** BigInt(decimals) + BigInt(frac || '0');
}

/**
 * Local simulate helpers for Phase 3 UI without a deployed contract.
 * Replace with real RPC reads once AmanaCore is on testnet.
 */
const simStore: {
  invoices: Map<number, InvoiceView & { claimSecret?: string }>;
  savings: Map<string, SavingsView>;
  nextId: number;
} = {
  invoices: new Map(),
  savings: new Map(),
  nextId: 1
};

export function simCreateInvoice(opts: {
  freelancer: string;
  amount: bigint;
  saveBps: number;
  description: string;
}): CreateInvoiceResult {
  const id = simStore.nextId++;
  const secretBytes = crypto.getRandomValues(new Uint8Array(32));
  const claimSecret = Array.from(secretBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const inv: InvoiceView & { claimSecret?: string } = {
    id,
    freelancer: opts.freelancer,
    client: opts.freelancer,
    amount: opts.amount,
    saveBps: opts.saveBps,
    status: 'Created',
    muxedId: id,
    createdAt: Math.floor(Date.now() / 1000),
    description: opts.description,
    claimSecret
  };
  simStore.invoices.set(id, inv);
  return { invoiceId: id, claimSecret, muxedId: id };
}

export function simListInvoices(freelancer: string): InvoiceView[] {
  return [...simStore.invoices.values()].filter((i) => i.freelancer === freelancer);
}

export function simGetInvoice(id: number): (InvoiceView & { claimSecret?: string }) | null {
  return simStore.invoices.get(id) ?? null;
}

export function simGetSavings(freelancer: string): SavingsView | null {
  return simStore.savings.get(freelancer) ?? null;
}

export function simFundInvoice(id: number): void {
  const inv = simStore.invoices.get(id);
  if (!inv || inv.status !== 'Created') throw new Error('Invalid invoice');
  inv.status = 'Funded';
  inv.fundedAt = Math.floor(Date.now() / 1000);
}

export function simReleaseInvoice(id: number): void {
  const inv = simStore.invoices.get(id);
  if (!inv || inv.status !== 'Funded') throw new Error('Invalid invoice');
  inv.status = 'Released';
  inv.releasedAt = Math.floor(Date.now() / 1000);
  const savingsAmt = (inv.amount * BigInt(inv.saveBps)) / 10_000n;
  if (savingsAmt > 0n) {
    const prev = simStore.savings.get(inv.freelancer);
    simStore.savings.set(inv.freelancer, {
      freelancer: inv.freelancer,
      principal: (prev?.principal ?? 0n) + savingsAmt,
      shares: (prev?.shares ?? 0n) + savingsAmt,
      lastUpdated: inv.releasedAt
    });
  }
}
