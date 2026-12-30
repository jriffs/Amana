<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Card } from '$lib/components/ui';
  import { indexer } from '$lib/indexer/client';
  import type { Invoice, Milestone } from '$lib/types';

  /** What the client is agreeing to. `agreed` stays false until locked terms are shown and accepted. */
  let { invoiceId, agreed = $bindable(false) }: { invoiceId: string; agreed?: boolean } = $props();

  let terms = $state<{ invoice: Invoice; milestones: Milestone[] } | null>(null);
  let failed = $state(false);

  const window = $derived.by(() => {
    const mins = Math.round((terms?.invoice.reviewWindowHours ?? 24) * 60);
    if (mins < 60) return `${mins} minutes`;
    const hours = Math.round(mins / 60);
    return hours === 1 ? '1 hour' : `${hours} hours`;
  });

  async function load() {
    failed = false;
    try {
      const [a, b] = await Promise.all([indexer.invoice(invoiceId), indexer.milestones(invoiceId)]);
      terms = { invoice: a.invoice, milestones: b.milestones };
    } catch {
      failed = true;
    }
  }
  onMount(load);
</script>

<Card padding="md">
  <h2>Before you pay</h2>
  {#if failed || (terms && !terms.invoice.termsLocked)}
    <p role="alert">
      {failed ? 'We couldn’t load the terms of this invoice.' : 'The terms of this invoice aren’t final yet.'} Payment stays off until they are shown here.
    </p>
    <Button size="sm" variant="secondary" onclick={load}>Check again</Button>
  {:else if !terms}
    <p role="status">Loading the terms…</p>
  {:else}
    {@const auto = terms.invoice.autoReleaseEnabled}
    <h3>Milestones</h3>
    {#if terms.milestones.length}
      <ol>
        {#each terms.milestones as m}
          <li><b>{m.title}</b>{#if m.description}<span>{m.description}</span>{/if}</li>
        {/each}
      </ol>
    {:else}
      <p>No milestones were set.</p>
    {/if}

    <div class="auto" class:on={auto}>
      <b>Auto-release is {auto ? 'ON' : 'off'}</b>
      {#if auto}
        <p>If you don’t respond within <strong>{window}</strong> of a delivery, AI reviews it, needing at least {Math.round((terms.invoice.autoReleaseConfidenceMin ?? 0.85) * 100)}% confidence.</p>
        {#if terms.invoice.autoReleaseMaxUsd}<p>This applies only to invoices up to {terms.invoice.autoReleaseMaxUsd} USDC.</p>{/if}
        <p><strong>The full payment is released without your approval</strong> only once every milestone has been delivered and has passed review, or you have accepted it.</p>
      {:else}
        <p>No AI policy will release your payment.</p>
      {/if}
    </div>
    <label><input type="checkbox" bind:checked={agreed} /> These match what I agreed with the freelancer</label>
  {/if}
</Card>

<style>
  h2 { margin: 0 0 12px; font-size: 18px; }
  h3 { margin: 0 0 8px; font-size: 14px; color: var(--text-secondary); }
  p { margin: 0 0 8px; font-size: 14px; }
  ol { margin: 0 0 12px; padding-left: 20px; overflow-wrap: anywhere; }
  li { margin-bottom: 8px; }
  li span { display: block; font-size: 14px; color: var(--text-secondary); white-space: pre-line; }
  .auto { margin: 12px 0; padding: 12px; background: var(--bg-subtle); border-radius: var(--radius-btn); }
  .auto.on { background: var(--color-warning-50); }
  label { display: flex; gap: 10px; align-items: center; min-height: 44px; font-size: 14px; font-weight: 500; }
  input { width: 20px; height: 20px; accent-color: var(--action); }
</style>
