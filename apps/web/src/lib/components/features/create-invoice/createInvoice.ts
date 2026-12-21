import { routes } from '$lib/config/navigation';
import { sampleClaimSecret } from '$lib/fixtures/sample';

export interface InvoiceDraft { amount: string; saveRatio: number; description: string; clientNote: string }
export interface CreatedInvoice { id: string; amount: number; saveRatio: number; description?: string; clientNote?: string; payLink: string; claimSecret: string }

export const DESCRIPTION_MAX = 80;
export const DEFAULT_SAVE_RATIO = 20;
export const emptyDraft = (): InvoiceDraft => ({ amount: '', saveRatio: DEFAULT_SAVE_RATIO, description: '', clientNote: '' });
export const parseAmount = (s: string) => Number(s.replace(/,/g, '')) || 0;

/** Same cents maths as SaveRatioControl, so the review step and the live preview always agree. */
export function splitAmounts(amount: number, pct: number) {
  const savings = Math.round(amount * pct) / 100;
  return { savings, liquid: Math.round((amount - savings) * 100) / 100 };
}

/** TODO(contract): create the invoice through AmanaCore. Mock for now; `simulate` (dev only, ?simulate=error) previews the failure. */
export async function createInvoice(draft: InvoiceDraft, simulate?: string | null): Promise<CreatedInvoice> {
  await new Promise((r) => setTimeout(r, 1200));
  if (simulate === 'error') throw new Error('Could not create the invoice');
  const id = 'INV-1043';
  return {
    id, amount: parseAmount(draft.amount), saveRatio: draft.saveRatio,
    description: draft.description.trim() || undefined, clientNote: draft.clientNote.trim() || undefined,
    payLink: `https://amana.app${routes.pay(id)}`, claimSecret: sampleClaimSecret
  };
}
