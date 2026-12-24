import { useLive } from '$lib/stellar/liveFlag';
import { createInvoiceOnChain, getFreelancerAddress } from '$lib/stellar/amanaClient';
import { toContractAmount, toSaveBps } from '$lib/stellar/mapInvoice';
import { routes } from '$lib/config/navigation';
import { sampleClaimSecret } from '$lib/fixtures/sample';
import { Buffer } from 'buffer';

export interface InvoiceDraft {
  amount: string;
  saveRatio: number;
  description: string;
  clientNote: string;
}
export interface CreatedInvoice {
  id: string;
  amount: number;
  saveRatio: number;
  description?: string;
  clientNote?: string;
  payLink: string;
  claimSecret: string;
}

export const DESCRIPTION_MAX = 80;
export const DEFAULT_SAVE_RATIO = 20;
export const emptyDraft = (): InvoiceDraft => ({
  amount: '',
  saveRatio: DEFAULT_SAVE_RATIO,
  description: '',
  clientNote: ''
});
export const parseAmount = (s: string) => Number(s.replace(/,/g, '')) || 0;

export function splitAmounts(amount: number, pct: number) {
  const savings = Math.round(amount * pct) / 100;
  return { savings, liquid: Math.round((amount - savings) * 100) / 100 };
}

export async function createInvoice(
  draft: InvoiceDraft,
  simulate?: string | null
): Promise<CreatedInvoice> {
  if (!useLive() || simulate) {
    await new Promise((r) => setTimeout(r, 1200));
    if (simulate === 'error') throw new Error('Could not create the invoice');
    const id = 'INV-1043';
    return {
      id,
      amount: parseAmount(draft.amount),
      saveRatio: draft.saveRatio,
      description: draft.description.trim() || undefined,
      clientNote: draft.clientNote.trim() || undefined,
      payLink: `https://amana.app${routes.pay(id)}`,
      claimSecret: sampleClaimSecret
    };
  }

  const amountHuman = parseAmount(draft.amount);
  if (!(amountHuman > 0)) {
    throw new Error('Enter an amount greater than zero.');
  }

  // Must be signed-in Passkey smart account
  const freelancer = await getFreelancerAddress();
  console.info('[createInvoice] freelancer', freelancer);

  try {
    const result = await createInvoiceOnChain({
      freelancer,
      amount: toContractAmount(amountHuman),
      saveBps: toSaveBps(draft.saveRatio),
      description: draft.description.trim() || 'Invoice',
      client: null
    });

    const secretHex =
      typeof result.claimSecret === 'string'
        ? result.claimSecret.replace(/^0x/, '')
        : result.claimSecret && (result.claimSecret as Uint8Array).length > 0
          ? Buffer.from(result.claimSecret as Uint8Array).toString('hex')
          : '';

    return {
      id: String(result.invoiceId),
      amount: amountHuman,
      saveRatio: draft.saveRatio,
      description: draft.description.trim() || undefined,
      clientNote: draft.clientNote.trim() || undefined,
      payLink: `${typeof window !== 'undefined' ? window.location.origin : ''}${routes.pay(String(result.muxedId))}`,
      claimSecret: secretHex // may be '' when kit omits return value
    };
  } catch (e) {
    console.error('[createInvoice] failed', e);
    // Re-throw with a readable message for the page
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(msg || 'We could not create this invoice on-chain.');
  }
}