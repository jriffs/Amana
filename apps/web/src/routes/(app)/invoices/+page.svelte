<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { dev } from '$app/environment';
  import { PageHeader } from '$lib/components/layout';
  import { Button, EmptyState, ErrorState, Input, Tabs } from '$lib/components/ui';
  import { InvoiceTable, loadInvoices } from '$lib/components/features/invoices';
  import { routes } from '$lib/config/navigation';
  import { INVOICE_STATUSES, type Invoice, type InvoiceStatus } from '$lib/types';
  import Plus from '@lucide/svelte/icons/plus';

  let status = $state<'loading' | 'error' | 'ready'>('loading');
  let invoices = $state<Invoice[]>([]);
  let tab = $state('all');
  let query = $state('');

  async function load() {
    status = 'loading';
    try { invoices = await loadInvoices(dev ? page.url.searchParams.get('state') : null); status = 'ready'; }
    catch { status = 'error'; }
  }
  onMount(load);

  const count = (s: InvoiceStatus) => invoices.filter((i) => i.status === s).length;
  const tabs = $derived([
    { id: 'all', label: 'All', count: status === 'ready' ? invoices.length : undefined },
    ...INVOICE_STATUSES.map((s) => ({ id: s, label: s, count: status === 'ready' ? count(s) : undefined }))
  ]);
  const q = $derived(query.trim().toLowerCase());
  const byTab = $derived(tab === 'all' ? invoices : invoices.filter((i) => i.status === tab));
  const shown = $derived(q ? byTab.filter((i) => i.id.toLowerCase().includes(q) || (i.description ?? '').toLowerCase().includes(q)) : byTab);

  const filterHint: Record<InvoiceStatus, string> = {
    Created: 'Invoices you create appear here until your client pays.',
    Funded: 'Invoices appear here once your client pays.',
    Released: 'Invoices appear here once your client releases the funds.',
    Cancelled: 'Cancelled invoices appear here.'
  };
</script>

<PageHeader title="Invoices">
  {#snippet action()}<Button href={routes.newInvoice} iconLeft={Plus}>Create invoice</Button>{/snippet}
</PageHeader>

{#if status === 'error'}
  <ErrorState onretry={load} />
{:else if status === 'ready' && invoices.length === 0}
  <EmptyState illustration="empty-invoices" title="No invoices yet" description="Invoices you create will show up here.">
    {#snippet action()}<Button href={routes.newInvoice} iconLeft={Plus}>Create invoice</Button>{/snippet}
  </EmptyState>
{:else}
  <div class="list">
    <Tabs {tabs} bind:value={tab} label="Filter invoices by status" idPrefix="inv" />
    <div class="search"><Input label="Search invoices" placeholder="Search by ID or description" bind:value={query} /></div>
    <div id="inv-panel" role="tabpanel" aria-labelledby="inv-tab-{tab}" aria-busy={status === 'loading' || undefined}>
      {#if status === 'loading'}
        <InvoiceTable invoices={[]} loading />
      {:else if shown.length > 0}
        <InvoiceTable invoices={shown} />
      {:else if q}
        <EmptyState title="No invoices match “{query.trim()}”" description="Try a different ID or description.">
          {#snippet action()}<Button variant="secondary" onclick={() => (query = '')}>Clear search</Button>{/snippet}
        </EmptyState>
      {:else}
        <EmptyState title="No {tab.toLowerCase()} invoices" description={filterHint[tab as InvoiceStatus]}>
          {#snippet action()}<Button variant="secondary" onclick={() => (tab = 'all')}>View all invoices</Button>{/snippet}
        </EmptyState>
      {/if}
    </div>
  </div>
{/if}

<style>
  .list { display: flex; flex-direction: column; gap: 16px; } .search { max-width: 360px; }
  [role='tabpanel'] { min-width: 0; }
</style>
