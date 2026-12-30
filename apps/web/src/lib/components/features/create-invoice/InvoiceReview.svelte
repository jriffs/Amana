<script lang="ts">
  import { REVIEW_WINDOWS } from './createInvoice';
  import { Button, Card, MoneyText } from '$lib/components/ui';
  import { formatMoney } from '$lib/utils/format';
  import { parseAmount, splitAmounts, type InvoiceDraft } from './createInvoice';

  /** Mobile only: one last look before the invoice is created. */
  type Props = { draft: InvoiceDraft; submitting?: boolean; onconfirm: () => void; onedit: () => void };
  let { draft, submitting = false, onconfirm, onedit }: Props = $props();
  const amount = $derived(parseAmount(draft.amount));
  const split = $derived(splitAmounts(amount, draft.saveRatio));
</script>

<div class="review">
  <Card padding="md">
    <span class="label">Amount</span>
    <MoneyText value={amount} size="xl" />
    <dl>
      <div><dt>Auto-save split</dt><dd>{draft.saveRatio}%</dd></div>
      <div><dt>You receive</dt><dd>${formatMoney(split.liquid)} liquid · ${formatMoney(split.savings)} goes to savings</dd></div>
      {#if draft.description.trim()}<div><dt>Description</dt><dd>{draft.description}</dd></div>{/if}
      {#if draft.milestones.some((m) => m.title.trim())}<div><dt>Milestones</dt><dd>{draft.milestones.filter((m) => m.title.trim()).length}</dd></div>{/if}
      {#if draft.autoReleaseEnabled}<div><dt>Auto-release</dt><dd>After {REVIEW_WINDOWS.find((o) => o.value === draft.reviewWindowMinutes)?.label}{draft.autoReleaseMaxUsd.trim() ? `, up to ${draft.autoReleaseMaxUsd} USDC` : ''}</dd></div>{/if}
      {#if draft.clientNote.trim()}<div><dt>Client note</dt><dd>{draft.clientNote}</dd></div>{/if}
    </dl>
  </Card>
  <Button size="lg" fullWidth loading={submitting} onclick={onconfirm}>{submitting ? 'Creating invoice' : 'Create invoice'}</Button>
  <Button size="lg" fullWidth variant="secondary" disabled={submitting} onclick={onedit}>Edit</Button>
</div>

<style>
  .review { display: flex; flex-direction: column; gap: 16px; max-width: 560px; }
  .label { display: block; font-size: 13px; font-weight: 500; color: var(--text-tertiary); }
  dl { margin: 8px 0 0; } dl div { display: flex; justify-content: space-between; gap: 12px; padding: 12px 0; border-top: 1px solid var(--border-subtle); font-size: 14px; }
  dt { color: var(--text-secondary); } dd { margin: 0; font-weight: 600; text-align: right; }
</style>
