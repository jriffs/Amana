import { useLive } from '$lib/stellar/liveFlag';
import {
  getConfig, getInvoice, cancelInvoiceOnChain
} from '$lib/stellar/amanaClient';
import { mapContractInvoice } from '$lib/stellar/mapInvoice';
import type { Invoice } from '$lib/types';
import { sampleInvoices, sampleClaimSecret } from '$lib/fixtures/sample';
import { routes } from '$lib/config/navigation';

/** Detail adds the claim secret, which only Created and Funded invoices still have. Never put it in a list, URL, toast or log. */
export type InvoiceDetail = Invoice & { payLink: string; claimSecret?: string };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Hackathon list strategy: walk 1..next_invoice_id via get_invoice.
 *  Replace with indexer (Phase B) later. Filter by freelancer client-side if needed. */
export async function loadInvoices(simulate?: string | null): Promise<Invoice[]> {
  if (!useLive() || simulate) {
    await wait(simulate === 'slow' ? 4000 : 600);
    if (simulate === 'error') throw new Error('Could not load invoices');
    return simulate === 'empty' ? [] : sampleInvoices;
  }

  const config = await getConfig();
  const next = Number(config.next_invoice_id);
  const out: Invoice[] = [];
  for (let id = 1; id < next; id++) {
    try {
      const raw = await getInvoice(id);
      out.push(mapContractInvoice(raw));
    } catch {
      // missing / error → skip
    }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function loadInvoice(id: string, simulate?: string | null): Promise<InvoiceDetail | null> {
  if (!useLive() || simulate) {
    // existing mock
    await wait(simulate === 'slow' ? 4000 : 600);
    if (simulate === 'error') throw new Error('Could not load the invoice');
    const inv = simulate === 'notfound' ? undefined : sampleInvoices.find((i) => i.id === id);
    if (!inv) return null;
    const open = inv.status === 'Created' || inv.status === 'Funded';
    return { ...inv, payLink: `https://amana.app${routes.pay(inv.id)}`, claimSecret: open ? sampleClaimSecret : undefined };
  }

  try {
    const raw = await getInvoice(Number(id));
    const inv = mapContractInvoice(raw);
    // Claim secret is NOT stored on-chain in clear — only returned at create time.
    // Detail page should only show secret if you still have it in sessionStorage from create flow.
    return {
      ...inv,
      payLink: `${window.location.origin}${routes.pay(String(raw.muxed_id ?? id))}`,
      claimSecret: undefined // never re-fetch; user must have saved it
    };
  } catch {
    return null;
  }
}

export async function cancelInvoice(inv: InvoiceDetail, simulate?: string | null): Promise<InvoiceDetail> {
  if (!useLive() || simulate) {
    await wait(800);
    if (simulate === 'cancelfail') throw new Error('Could not cancel');
    return { ...inv, status: 'Cancelled', cancelledAt: new Date().toISOString(), claimSecret: undefined };
  }

  if (inv.status !== 'Created') throw new Error('Only Created invoices can be cancelled');
  await cancelInvoiceOnChain(Number(inv.id));
  return { ...inv, status: 'Cancelled', cancelledAt: new Date().toISOString(), claimSecret: undefined };
}

export const lastUpdated = (i: Invoice) => i.cancelledAt ?? i.releasedAt ?? i.fundedAt ?? i.createdAt;
