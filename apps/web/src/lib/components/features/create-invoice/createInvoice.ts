import { useLive } from '$lib/stellar/liveFlag';
import { createInvoiceOnChain, getFreelancerAddress } from '$lib/stellar/amanaClient';
import { toContractAmount, toSaveBps } from '$lib/stellar/mapInvoice';
import { routes } from '$lib/config/navigation';
import { sampleClaimSecret } from '$lib/fixtures/sample';
import { Buffer } from 'buffer';
import { indexer } from '$lib/indexer/client';

export interface MilestoneDraft {
  title: string;
  description: string;
}

export interface InvoiceDraft {
  amount: string;
  saveRatio: number;
  description: string;
  clientNote: string;
  milestones: MilestoneDraft[];
  autoReleaseEnabled: boolean;
  reviewWindowMinutes: string; // one of REVIEW_WINDOWS
  autoReleaseMaxUsd: string; // Human USDC; empty = no cap
}

export interface CreatedInvoice {
  id: string;
  amount: number;
  saveRatio: number;
  description?: string;
  clientNote?: string;
  payLink: string;
  claimSecret: string;
  autoReleaseEnabled: boolean;
  /** Optional settings that didn't save. The invoice itself exists. */
  warnings?: string[];
}

export const REVIEW_WINDOWS = [
  { value: '10', label: '10 minutes' },
  { value: '30', label: '30 minutes' },
  { value: '60', label: '1 hour' },
  { value: '360', label: '6 hours' },
  { value: '1440', label: '24 hours' },
  { value: '4320', label: '3 days' },
  { value: '10080', label: '7 days' }
];

export const DESCRIPTION_MAX = 80;
export const DEFAULT_SAVE_RATIO = 20;
export const emptyDraft = (): InvoiceDraft => ({
  amount: '',
  saveRatio: DEFAULT_SAVE_RATIO,
  description: '',
  clientNote: '',
  milestones: [],
  autoReleaseEnabled: false,
  reviewWindowMinutes: '1440',
  autoReleaseMaxUsd: '',
});
export const parseAmount = (s: string) => Number(s.replace(/,/g, '')) || 0;

export function splitAmounts(amount: number, pct: number) {
  const savings = Math.round(amount * pct) / 100;
  return { savings, liquid: Math.round((amount - savings) * 100) / 100 };
}

async function storeClaimSecretWithRetry(id: string, secretHex: string) {
  let lastErr: unknown;
  for (let i = 0; i < 4; i++) {
    try {
      return await indexer.storeClaimSecret(id, secretHex);
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
  throw lastErr;
}

/** Poll until indexer has the invoice row (inv_crt applied). */
async function waitForIndexedInvoice(id: string, attempts = 12): Promise<boolean> {
  for (let i = 0; i < attempts; i++) {
    try {
      await indexer.invoice(id);
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, 800 + i * 200)); // ~0.8s → ~3s backoff
    }
  }
  return false;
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
      autoReleaseEnabled: draft.autoReleaseEnabled,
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

  // Approach B: secret lives in the browser
  const claimSecret = crypto.getRandomValues(new Uint8Array(32));

  try {
    const result = await createInvoiceOnChain({
      freelancer,
      amount: toContractAmount(amountHuman),
      saveBps: toSaveBps(draft.saveRatio),
      description: draft.description.trim() || 'Invoice',
      client: null,
      claimSecret
    });

    const secretHex = Buffer.from(result.claimSecret).toString('hex');
    const id = String(result.invoiceId);

    // Wait for inv_crt to land in Postgres
    const indexed = await waitForIndexedInvoice(id);
    if (!indexed) {
      console.warn('[createInvoice] invoice not indexed yet; skipping off-chain side effects');
      // Still return success — on-chain invoice exists; user has secret for manual release
      return {
        id,
        amount: amountHuman,
        saveRatio: draft.saveRatio,
        description: draft.description.trim() || undefined,
        clientNote: draft.clientNote.trim() || undefined,
        autoReleaseEnabled: false,
        warnings: draft.autoReleaseEnabled || draft.milestones.some((m) => m.title.trim())
          ? ['Milestones and auto-release weren’t saved. Release this invoice manually.']
          : [],
        payLink: `${typeof window !== 'undefined' ? window.location.origin : ''}${routes.pay(String(result.muxedId))}`,
        claimSecret: secretHex,
      };
    }

    const warnings: string[] = [];
    const milestones = draft.milestones
      .filter((m) => m.title.trim())
      .map((m, i) => ({
        title: m.title.trim(),
        description: m.description.trim() || undefined,
        sortOrder: i
      }));
    let milestonesSaved = false;
    if (milestones.length) {
      try {
        await indexer.setMilestones(id, milestones);
        milestonesSaved = true;
      } catch (e) {
        console.error('[createInvoice] setMilestones failed', e);
        warnings.push('Your milestones weren’t saved.');
      }
    }

    // Saving the policy also locks the terms, so it runs for every invoice, after the milestones.
    const wantAuto = draft.autoReleaseEnabled && milestonesSaved;
    let locked = false;
    for (let attempt = 0; attempt < 3 && !locked; attempt++) {
      try {
        if (attempt) await new Promise((r) => setTimeout(r, 2000));
        await indexer.setInvoicePolicy(id, {
          autoReleaseEnabled: wantAuto,
          reviewWindowHours: Math.max(10, Number(draft.reviewWindowMinutes) || 1440) / 60,
          autoReleaseMaxUsd: draft.autoReleaseMaxUsd.trim()
            ? parseAmount(draft.autoReleaseMaxUsd)
            : null,
          autoReleaseConfidenceMin: 0.85
        });
        locked = true;
      } catch (e) {
        console.error('[createInvoice] saving terms failed', e);
      }
    }
    if (!locked) warnings.push('The terms weren’t saved, so your client can’t pay this invoice. Create a new one.');

    let autoReleaseOn = false;
    if (draft.autoReleaseEnabled) {
      try {
        if (!wantAuto || !locked) throw new Error('terms not saved');
        await storeClaimSecretWithRetry(id, secretHex);
        autoReleaseOn = true;
      } catch (e) {
        console.error('[createInvoice] auto-release setup failed', e);
        warnings.push('Auto-release couldn’t be set up. Release manually.');
      }
    }

    return {
      id,
      amount: amountHuman,
      saveRatio: draft.saveRatio,
      description: draft.description.trim() || undefined,
      clientNote: draft.clientNote.trim() || undefined,
      autoReleaseEnabled: autoReleaseOn,
      warnings,
      payLink: `${typeof window !== 'undefined' ? window.location.origin : ''}${routes.pay(String(result.muxedId))}`,
      claimSecret: secretHex, // still show once to user for manual path
    };
  } catch (e) {
    console.error('[createInvoice] failed', e);
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(msg || 'We could not create this invoice on-chain.');
  }
}