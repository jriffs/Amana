<script lang="ts">
  import { page } from '$app/stores';
  import {
    simGetInvoice,
    simFundInvoice,
    simReleaseInvoice,
    formatUsdc,
    type InvoiceView
  } from '$lib/amanaClient';

  const id = $derived(Number($page.params.id));
  let inv = $state<(InvoiceView & { claimSecret?: string }) | null>(null);
  let message = $state<string | null>(null);

  $effect(() => {
    inv = simGetInvoice(id);
  });

  function fund() {
    try {
      simFundInvoice(id);
      inv = simGetInvoice(id);
      message = 'Simulated deposit — invoice Funded.';
    } catch (e) {
      message = e instanceof Error ? e.message : 'Fund failed';
    }
  }

  function release() {
    try {
      simReleaseInvoice(id);
      inv = simGetInvoice(id);
      message = 'Released. Savings share credited.';
    } catch (e) {
      message = e instanceof Error ? e.message : 'Release failed';
    }
  }

  function copyLink() {
    if (!inv) return;
    navigator.clipboard?.writeText(`${location.origin}/pay/${inv.muxedId}`);
    message = 'Payment link copied.';
  }
</script>

{#if !inv}
  <div class="card"><p>Invoice not found.</p></div>
{:else}
  <div class="card">
    <p class="eyebrow">Invoice #{inv.id}</p>
    <h1>{inv.description || 'Freelance work'}</h1>
    <p class="amount money">${formatUsdc(inv.amount)} USDC</p>
    <p>
      Status
      <span class="badge badge-{inv.status.toLowerCase()}">{inv.status}</span>
    </p>
    <p class="meta">Save on release: {(inv.saveBps / 100).toFixed(0)}%</p>
    <p class="meta">Muxed id: {inv.muxedId}</p>

    <div class="actions">
      {#if inv.status === 'Created'}
        <a class="btn btn-primary" href="/pay/{inv.muxedId}">Open payment page</a>
        <button class="btn btn-secondary" type="button" onclick={copyLink}>Copy payment link</button>
        <button class="btn btn-secondary" type="button" onclick={fund}>Simulate fund</button>
      {/if}
      {#if inv.status === 'Funded'}
        <button class="btn btn-primary" type="button" onclick={release}>Simulate release</button>
      {/if}
      <a class="btn btn-secondary" href="/invoices">Back</a>
    </div>

    {#if inv.claimSecret}
      <details>
        <summary>Claim secret</summary>
        <code class="mono">{inv.claimSecret}</code>
      </details>
    {/if}
    {#if message}
      <p class="info">{message}</p>
    {/if}
  </div>
{/if}

<style>
  .eyebrow {
    font-size: 13px;
    color: var(--neutral-500);
    margin: 0 0 4px;
  }
  h1 {
    margin: 0 0 8px;
    font-size: 24px;
  }
  .amount {
    font-size: 32px;
    margin: 0 0 12px;
  }
  .meta {
    font-size: 14px;
    color: var(--neutral-700);
    margin: 4px 0;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: 24px 0;
  }
  .mono {
    display: block;
    margin-top: 8px;
    font-family: ui-monospace, monospace;
    font-size: 11px;
    word-break: break-all;
    background: var(--neutral-100);
    padding: 10px;
    border-radius: 8px;
  }
  .info {
    margin-top: 12px;
    font-size: 14px;
    color: var(--neutral-700);
  }
  details {
    margin-top: 16px;
    font-size: 14px;
  }
</style>
