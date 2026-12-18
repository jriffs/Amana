<script lang="ts">
  import { wallet } from '$lib/wallet.svelte';
  import { simListInvoices, formatUsdc, type InvoiceView } from '$lib/amanaClient';

  let invoices = $state<InvoiceView[]>([]);

  $effect(() => {
    if (wallet.address) {
      invoices = simListInvoices(wallet.address);
    } else {
      invoices = [];
    }
  });
</script>

<header class="head">
  <h1>Invoices</h1>
  <a class="btn btn-primary" href="/invoices/create">Create</a>
</header>

{#if !wallet.connected}
  <p><a href="/onboarding">Connect a wallet</a> to list invoices.</p>
{:else if invoices.length === 0}
  <div class="card">
    <p>No invoices yet.</p>
    <a class="btn btn-primary" href="/invoices/create">Create your first</a>
  </div>
{:else}
  <table>
    <thead>
      <tr>
        <th>ID</th>
        <th>Description</th>
        <th>Amount</th>
        <th>Status</th>
        <th></th>
      </tr>
    </thead>
    <tbody>
      {#each invoices as inv}
        <tr>
          <td>#{inv.id}</td>
          <td>{inv.description || '—'}</td>
          <td class="money">${formatUsdc(inv.amount)}</td>
          <td><span class="badge badge-{inv.status.toLowerCase()}">{inv.status}</span></td>
          <td><a href="/invoices/{inv.id}">View</a></td>
        </tr>
      {/each}
    </tbody>
  </table>
{/if}

<style>
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;
  }
  h1 {
    margin: 0;
    font-size: 28px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    background: var(--white);
    border-radius: 12px;
    overflow: hidden;
    box-shadow: var(--shadow-card);
  }
  th,
  td {
    text-align: left;
    padding: 12px 16px;
    border-bottom: 1px solid var(--neutral-100);
    font-size: 14px;
  }
  th {
    font-size: 12px;
    color: var(--neutral-500);
    font-weight: 500;
  }
</style>
