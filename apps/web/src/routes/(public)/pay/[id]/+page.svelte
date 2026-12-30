<script lang="ts">
  import { onMount, onDestroy, untrack } from 'svelte';
  import { dev } from '$app/environment';
  import { page } from '$app/state';
  import { Button, EmptyState, ErrorState, Skeleton, toast } from '$lib/components/ui';
  import {
    InvoiceSummary,
    PaymentPanel,
    PaymentProgress,
    SettlementStatus,
    TermsCard,
    PayStore,
    type PayMock,
  } from '$lib/components/features/pay';
  import { useLive } from '$lib/stellar/liveFlag';
  import { routes } from '$lib/config/navigation';
  import { formatMoney } from '$lib/utils/format';

  const store = new PayStore();
  // Mock mode has no relayer to read terms from.
  let agreed = $state(!useLive());
  const id = $derived(page.params.id ?? '');
  const mock = dev ? ((page.url.searchParams.get('mock') as PayMock) ?? undefined) : undefined;

  onMount(() => {
    void store.loadInvoice(id, mock, 'pay');
  });

  onDestroy(() => {
    store.stopPolling();
  });

  let lastNetwork = store.network;
  $effect(() => {
    const n = store.network;
    if (n === lastNetwork) return;
    lastNetwork = n;
    untrack(() => {
      if (store.wallet === 'connected') void store.refresh(mock);
    });
  });

  async function pay() {
    const ok = await store.pay(mock);
    if (!ok) toast.error('We couldn’t complete this payment. Nothing was charged. Try again.');
  }
  async function simulate() {
    const ok = await store.paySimulate();
    if (!ok) toast.error('We couldn’t complete this simulation. Try again.');
  }
</script>

<svelte:head><title>Pay invoice · Amana</title></svelte:head>
<h1 class="sr-only">Pay invoice {id}</h1>

{#if store.load === 'loading'}
  <div class="stack" aria-busy="true" role="status" aria-label="Loading invoice">
    <Skeleton variant="block" height={200} />
    <Skeleton variant="block" height={44} />
    <Skeleton variant="block" height={52} />
  </div>
{:else if store.load === 'error'}
  <ErrorState onretry={() => store.loadInvoice(id, mock, 'pay')} />
{:else if store.load === 'not-found'}
  <EmptyState
    illustration="error"
    title="Invoice not found or already cancelled"
    description="Check the link with the person who sent it."
  />
{:else if store.invoice}
  {#if store.paidBefore && store.invoice.status === 'Released'}
    <EmptyState
      illustration="already-paid"
      title="This invoice has already been paid"
      description="There’s nothing more to do here."
    >
      {#snippet action()}
        <Button variant="secondary" href={routes.landing}>See how Amana works</Button>
      {/snippet}
    </EmptyState>
  {:else if store.payment === 'funded' || store.invoice.status === 'Funded'}
    <EmptyState
      illustration="payment-success"
      title="Payment received"
      description={`Your ${formatMoney(store.invoice.amount)} USDC is held safely. You can now release the milestone when work is done.`}
    >
      {#snippet action()}
        <Button href={routes.release(store.invoice?.id ?? id)}>Release milestone</Button>
      {/snippet}
    </EmptyState>
  {:else if store.payment === 'settling'}
    <div class="stack">
      <InvoiceSummary invoice={store.invoice} />
      <SettlementStatus
        amount={store.invoice.amount}
        activeStep={store.activeStep}
        canRelease={store.canRelease}
        failed={store.settlementFailed}
        lastError={store.lastError}
        releaseHref={routes.release(store.invoice.id)}
        statusUrl={page.url.href}
      />
    </div>
  {:else}
    <div class="stack">
      <InvoiceSummary invoice={store.invoice} />
      {#if useLive() && store.payment !== 'processing'}
        <TermsCard invoiceId={store.invoice.id} bind:agreed />
      {/if}
      {#if store.payment === 'processing'}
        <PaymentProgress amount={store.invoice.amount} />
      {:else if agreed}
        <PaymentPanel {store} {mock} onpay={pay} onsimulate={simulate} />
      {/if}
    </div>
  {/if}
{/if}

<style>
  .stack {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
</style>