import type { Invoice } from '$lib/types';
import { sampleInvoices, sampleClaimSecret } from '$lib/fixtures/sample';
import { routes } from '$lib/config/navigation';

/** Detail adds the claim secret, which only Created and Funded invoices still have. Never put it in a list, URL, toast or log. */
export type InvoiceDetail = Invoice & { payLink: string; claimSecret?: string };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** TODO(api): replace the three functions below with the real reads / contract calls. They use the design sample content.
 *  Dev only: ?state=empty | error | slow (list) and ?state=error | notfound | slow (detail) preview those states. */
export async function loadInvoices(simulate?: string | null): Promise<Invoice[]> {
  await wait(simulate === 'slow' ? 4000 : 600);
  if (simulate === 'error') throw new Error('Could not load invoices');
  return simulate === 'empty' ? [] : sampleInvoices;
}

export async function loadInvoice(id: string, simulate?: string | null): Promise<InvoiceDetail | null> {
  await wait(simulate === 'slow' ? 4000 : 600);
  if (simulate === 'error') throw new Error('Could not load the invoice');
  const inv = simulate === 'notfound' ? undefined : sampleInvoices.find((i) => i.id === id);
  if (!inv) return null;
  const open = inv.status === 'Created' || inv.status === 'Funded';
  return { ...inv, payLink: `https://amana.app${routes.pay(inv.id)}`, claimSecret: open ? sampleClaimSecret : undefined };
}

/** Only a Created invoice can be cancelled. `simulate` = ?state=cancelfail previews the failure. */
export async function cancelInvoice(inv: InvoiceDetail, simulate?: string | null): Promise<InvoiceDetail> {
  await wait(800);
  if (simulate === 'cancelfail') throw new Error('Could not cancel');
  return { ...inv, status: 'Cancelled', cancelledAt: new Date().toISOString(), claimSecret: undefined };
}

export const lastUpdated = (i: Invoice) => i.cancelledAt ?? i.releasedAt ?? i.fundedAt ?? i.createdAt;
