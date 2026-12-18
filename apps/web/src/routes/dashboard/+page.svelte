<script lang="ts">
  import { onMount } from 'svelte';
  import { wallet } from '$lib/wallet.svelte';
  import { simListInvoices, simGetSavings, formatUsdc, type InvoiceView } from '$lib/amanaClient';
  import { shortAddress } from '$lib/passkey';

  let invoices = $state<InvoiceView[]>([]);
  let savingsPrincipal = $state(0n);

  onMount(() => {
    if (wallet.address) {
      invoices = simListInvoices(wallet.address);
      savingsPrincipal = simGetSavings(wallet.address)?.principal ?? 0n;
    }
  });

  $effect(() => {
    if (wallet.address) {
      invoices = simListInvoices(wallet.address);
      savingsPrincipal = simGetSavings(wallet.address)?.principal ?? 0n;
    }
  });

  const openCount = $derived(invoices.filter((i) => i.status === 'Created' || i.status === 'Funded').length);
  const fundedCount = $derived(invoices.filter((i) => i.status === 'Funded').length);
</script>

{#if !wallet.connected}
  <div class="card">
    <p>Connect a Passkey wallet to see your dashboard.</p>
    <a class="btn btn-primary" href="/onboarding">Onboarding</a>
  </div>
{:else}
  <header class="head">
    <div>
      <h1>Dashboard</h1>
      <p class="sub mono">{shortAddress(wallet.address ?? '', 6)}</p>
    </div>
    <a class="btn btn-primary" href="/invoices/create">New invoice</a>
  </header>

  <div class="stats">
    <div class="card stat">
      <span>Open invoices</span>
      <strong>{openCount}</strong>
    </div>
    <div class="card stat">
      <span>Awaiting release</span>
      <strong>{fundedCount}</strong>
    </div>
    <div class="card stat">
      <span>Savings principal</span>
      <strong class="money yield">${formatUsdc(savingsPrincipal)}</strong>
    </div>
  </div>

  <h2>Recent invoices</h2>
  {#if invoices.length === 0}
    <p class="empty">No invoices yet. Create one to get a payment link.</p>
  {:else}
    <ul class="list">
      {#each invoices.slice(0, 5) as inv}
        <li>
          <a href="/invoices/{inv.id}">
            <span>#{inv.id} · {inv.description || 'Invoice'}</span>
            <span class="money">${formatUsdc(inv.amount)}</span>
            <span class="badge badge-{inv.status.toLowerCase()}">{inv.status}</span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}
{/if}

<style>
  .head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 24px;
    gap: 16px;
  }
  h1 {
    margin: 0;
    font-size: 28px;
  }
  .sub {
    margin: 4px 0 0;
    color: var(--neutral-500);
    font-size: 13px;
  }
  .mono {
    font-family: ui-monospace, monospace;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 12px;
    margin-bottom: 32px;
  }
  .stat span {
    display: block;
    font-size: 13px;
    color: var(--neutral-500);
    margin-bottom: 6px;
  }
  .stat strong {
    font-size: 24px;
  }
  h2 {
    font-size: 16px;
    margin: 0 0 12px;
  }
  .empty {
    color: var(--neutral-500);
  }
  .list {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  .list a {
    display: grid;
    grid-template-columns: 1fr auto auto;
    gap: 12px;
    align-items: center;
    padding: 14px 16px;
    background: var(--white);
    border-radius: 12px;
    margin-bottom: 8px;
    color: inherit;
    box-shadow: var(--shadow-card);
  }
</style>
