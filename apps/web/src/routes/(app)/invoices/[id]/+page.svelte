<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { dev } from '$app/environment';
  import { PageHeader } from '$lib/components/layout';
  import { Button, Card, EmptyState, ErrorState, Modal, Skeleton, toast } from '$lib/components/ui';
  import { AmountCard, InvoiceActions, InvoiceHeaderCard, InvoiceHistory, PaymentCard, YieldPanel, cancelInvoice, loadInvoice } from '$lib/components/features/invoices';
  import type { InvoiceDetail } from '$lib/components/features/invoices';
  import { routes } from '$lib/config/navigation';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';

  let status = $state<'loading' | 'error' | 'ready'>('loading');
  let invoice = $state<InvoiceDetail | null>(null);
  let confirming = $state(false);
  let cancelling = $state(false);
  const simulate = () => (dev ? page.url.searchParams.get('state') : null);

  async function load() {
    status = 'loading';
    try { invoice = await loadInvoice(page.params.id ?? '', simulate()); status = 'ready'; }
    catch { status = 'error'; }
  }
  onMount(load);

  async function confirmCancel() {
    if (!invoice || cancelling) return;
    cancelling = true;
    try {
      invoice = await cancelInvoice(invoice, simulate());
      confirming = false;
      toast.success('Invoice cancelled');
    } catch {
      toast.error('We couldn’t cancel this invoice. Nothing was changed. Try again.');
    } finally { cancelling = false; }
  }
</script>

<PageHeader title="Invoice details" />

<div class="back"><Button variant="ghost" href={routes.invoices} iconLeft={ChevronLeft}>Back to invoices</Button></div>

{#if status === 'error'}
  <ErrorState onretry={load} />
{:else if status === 'ready' && !invoice}
  <EmptyState illustration="error" title="We couldn’t find this invoice" description="Invoice not found or already cancelled.">
    {#snippet action()}<Button href={routes.invoices}>Back to invoices</Button>{/snippet}
  </EmptyState>
{:else if status === 'loading' || !invoice}
  <div class="grid" aria-busy="true">
    <div class="col">
      <Card padding="md"><Skeleton variant="text" lines={3} /></Card>
      <Card padding="md"><Skeleton variant="stat" /><div class="gap"></div><Skeleton variant="text" lines={2} /></Card>
    </div>
    <div class="col"><Card padding="md"><Skeleton variant="block" height={44} /><div class="gap"></div><Skeleton variant="block" height={44} /></Card></div>
  </div>
{:else}
  <div class="grid">
    <div class="col main">
      <InvoiceHeaderCard {invoice} />
      <div class="actions-narrow"><InvoiceActions {invoice} oncancel={() => (confirming = true)} /></div>
      <AmountCard {invoice} />
      {#if invoice.status === 'Funded' && invoice.accruedYield}<YieldPanel accrued={invoice.accruedYield} />{/if}
      <div class="pay-narrow">{#if invoice.status === 'Created' || invoice.status === 'Funded'}<PaymentCard {invoice} />{/if}</div>
      <InvoiceHistory {invoice} />
    </div>
    <div class="col side">
      <InvoiceActions {invoice} oncancel={() => (confirming = true)} />
      {#if invoice.status === 'Created' || invoice.status === 'Funded'}<PaymentCard {invoice} />{/if}
    </div>
  </div>

  <Modal bind:open={confirming} title="Cancel this invoice?" dismissible={!cancelling}>
    {invoice.id} will stop accepting payments.
    {#snippet actions()}
      <Button variant="secondary" disabled={cancelling} onclick={() => (confirming = false)}>Keep invoice</Button>
      <Button variant="destructive" loading={cancelling} onclick={confirmCancel}>Cancel invoice</Button>
    {/snippet}
  </Modal>
{/if}

<style>
  .back { margin: -8px 0 8px -8px; }
  .grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: start; }
  .col { display: flex; flex-direction: column; gap: 16px; min-width: 0; } .gap { height: 16px; }
  .side { display: none; }
  @media (min-width: 1024px) {
    .grid { grid-template-columns: minmax(0, 1fr) 360px; } .side { display: flex; } .actions-narrow, .pay-narrow { display: none; }
  }
</style>
