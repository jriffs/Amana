<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { dev } from '$app/environment';
  import { page } from '$app/state';
  import { Button, EmptyState, ErrorState, Skeleton, toast } from '$lib/components/ui';
  import { InvoiceSummary, PaymentPanel, PaymentProgress, PayStore, type PayMock } from '$lib/components/features/pay';
  import { routes } from '$lib/config/navigation';
  import { formatMoney } from '$lib/utils/format';

  const store = new PayStore();
  const id = $derived(page.params.id ?? '');
  // Dev only: ?mock=slow | error | invalid | paid | wrong-network | low-balance | pay-error
  const mock = dev ? ((page.url.searchParams.get('mock') as PayMock) ?? undefined) : undefined;

  onMount(() => { void store.loadInvoice(id, mock, 'pay'); });

  // Changing network re-reads the wallet's balance and network.
  let lastNetwork = store.network;
  $effect(() => {
    const n = store.network;
    if (n === lastNetwork) return;
    lastNetwork = n;
    untrack(() => { if (store.wallet === 'connected') void store.refresh(mock); });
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

{#if store.load === "loading"}
  <div
    class="stack"
    aria-busy="true"
    role="status"
    aria-label="Loading invoice"
  >
    <Skeleton variant="block" height={200} />
    <Skeleton variant="block" height={44} />
    <Skeleton variant="block" height={52} />
  </div>
{:else if store.load === "error"}
  <ErrorState onretry={() => store.loadInvoice(id, mock, "pay")} />
{:else if store.load === "not-found"}
  <EmptyState
    illustration="error"
    title="Invoice not found or already cancelled"
    description="Check the link with the person who sent it."
  />
{:else if store.invoice}
  {#if store.paidBefore}
    <EmptyState
      illustration="already-paid"
      title="This invoice has already been paid"
      description="There’s nothing more to do here."
    >
      {#snippet action()}<Button variant="secondary" href={routes.landing}>
          See how Amana works
        </Button>{/snippet}
    </EmptyState>
  {:else if store.payment === "funded"}
    <EmptyState
      illustration="payment-success"
      title="Payment received"
      description={`Your ${formatMoney(store.invoice.amount)} USDC is held safely. You can now release the milestone when work is done.`}
    >
      {#snippet action()}<Button href={routes.release(store.invoice?.id ?? id)}>
          Release milestone
        </Button>{/snippet}
    </EmptyState>
  {:else}
    <div class="stack">
      <InvoiceSummary invoice={store.invoice} />
      {#if store.payment === "processing"}
        <PaymentProgress amount={store.invoice.amount} />
      {:else}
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
