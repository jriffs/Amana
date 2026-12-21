<script lang="ts">
  import { Button, Input, SaveRatioControl } from '$lib/components/ui';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import CircleAlert from '@lucide/svelte/icons/circle-alert';
  import { DESCRIPTION_MAX, parseAmount, type InvoiceDraft } from './createInvoice';

  type Props = { draft: InvoiceDraft; submitting?: boolean; failed?: boolean; /** Mobile goes to the review step first. */ review?: boolean; onsubmit: () => void };
  let { draft = $bindable(), submitting = false, failed = false, review = false, onsubmit }: Props = $props();

  let amountTouched = $state(false);
  let advanced = $state(false);
  const amount = $derived(parseAmount(draft.amount));
  const amountError = $derived(amountTouched && amount <= 0 ? 'Enter an amount above 0.00' : undefined);
  const descError = $derived(draft.description.length > DESCRIPTION_MAX ? 'Keep the description to 80 characters or fewer' : undefined);
  const invalid = $derived(amount <= 0 || !!descError);

  function submit(e: SubmitEvent) {
    e.preventDefault();
    amountTouched = true;
    if (!invalid && !submitting) onsubmit();
  }
</script>

<form class="form" onsubmit={submit} novalidate>
  {#if failed}
    <p class="notice" role="alert"><CircleAlert size={16} strokeWidth={2} aria-hidden="true" />We couldn’t create this invoice. Nothing was charged. Try again.</p>
  {/if}
  <Input label="Amount" variant="money" bind:value={draft.amount} placeholder="0.00" helper="Invoices are in USDC." error={amountError}
    disabled={submitting} onblur={() => (amountTouched = true)} />
  <SaveRatioControl amount={amount} bind:value={draft.saveRatio} disabled={submitting} />
  <Input label="Description (optional)" bind:value={draft.description} maxlength={DESCRIPTION_MAX} counter error={descError} disabled={submitting} />
  <Input label="Client note (optional)" bind:value={draft.clientNote} placeholder="For example, the client’s name" disabled={submitting} />
  <div class="adv">
    <button type="button" class="adv-toggle" aria-expanded={advanced} onclick={() => (advanced = !advanced)}>
      Advanced <ChevronDown size={20} aria-hidden="true" />
    </button>
    {#if advanced}<p class="adv-body">Deadlines and other options are coming soon.</p>{/if}
  </div>
  <Button type="submit" size="lg" fullWidth loading={submitting} disabled={invalid && !submitting}>
    {submitting ? 'Creating invoice' : review ? 'Review invoice' : 'Create invoice'}
  </Button>
</form>

<style>
  .form { display: flex; flex-direction: column; gap: 24px; max-width: 560px; }
  .notice { display: flex; gap: 10px; align-items: flex-start; margin: 0; padding: 12px 14px; font-size: 14px; line-height: 1.45;
    background: var(--color-error-50); color: var(--color-error-700); border-radius: var(--radius-btn); }
  .notice :global(svg) { flex: none; margin-top: 2px; }
  .adv { border-top: 1px solid var(--border-subtle); }
  .adv-toggle { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 44px; padding: 0; background: none; border: 0;
    font: inherit; font-size: 15px; font-weight: 500; color: var(--text-secondary); cursor: pointer; border-radius: var(--radius-input); }
  .adv-toggle :global(svg) { transition: transform var(--duration-fast) var(--ease); }
  .adv-toggle[aria-expanded='true'] :global(svg) { transform: rotate(180deg); }
  .adv-body { margin: 0 0 12px; font-size: 14px; color: var(--text-secondary); }
  @media (prefers-reduced-motion: reduce) { .adv-toggle :global(svg) { transition: none; } }
</style>
