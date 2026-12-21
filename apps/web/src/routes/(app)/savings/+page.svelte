<script lang="ts">
  import { onMount } from 'svelte';
  import { dev } from '$app/environment';
  import { page } from '$app/state';
  import { PageHeader } from '$lib/components/layout';
  import { Button, EmptyState, ErrorState, Modal, toast } from '$lib/components/ui';
  import { BalanceHero, SavingsHistory, SavingsSkeleton, SavingsStore, WithdrawForm } from '$lib/components/features/savings';
  import type { MockMode } from '$lib/components/features/savings/savings.service';
  import { routes } from '$lib/config/navigation';
  import { formatMoney } from '$lib/utils/format';
  import Lock from '@lucide/svelte/icons/lock';

  const store = new SavingsStore();
  // Dev only: /savings?mock=empty | error | slow | withdraw-error
  const mock = dev ? (page.url.searchParams.get('mock') as MockMode) ?? undefined : undefined;

  let amount = $state('');
  let reviewing = $state<number | null>(null);
  let confirmOpen = $state(false);

  onMount(() => { void store.load(mock); });

  function review(value: number) { reviewing = value; confirmOpen = true; }

  async function confirm() {
    if (reviewing === null) return;
    const value = reviewing;
    const ok = await store.withdraw(value, mock);
    confirmOpen = false;
    if (ok) {
      toast.success(`Withdrawal complete · ${formatMoney(value)} USDC`);
      amount = '';
    } else {
      toast.error('We couldn’t complete this withdrawal. Nothing was moved. Try again.');
    }
    reviewing = null;
  }
  // The confirm dialog closes as soon as the request is accepted; the page then shows the processing banner.
  $effect(() => { if (store.withdrawal === 'pending') confirmOpen = false; });
</script>

<PageHeader title="Savings" />

<div class="savings" aria-busy={store.status === 'loading'}>
  {#if store.status === 'loading'}
    <SavingsSkeleton />
  {:else if store.status === 'error'}
    <ErrorState onretry={() => store.load(mock)} />
  {:else}
    <BalanceHero summary={store.summary} total={store.total} />
    <p class="edu"><Lock size={20} aria-hidden="true" />Your savings stay in a yield vault until you withdraw.</p>

    {#if store.withdrawal === 'pending'}
      <p class="pending" role="status"><span class="dot" aria-hidden="true"></span>Payment is being processed — this can take a minute.</p>
    {/if}

    {#if store.isEmpty}
      <EmptyState illustration="empty-savings" title="No savings yet" description="Set an auto-save split on an invoice and your savings start earning.">
        {#snippet action()}<Button href={routes.newInvoice}>Create invoice</Button>{/snippet}
      </EmptyState>
      <Button variant="secondary" fullWidth disabled iconLeft={Lock}>Cash out to Naira — coming soon</Button>
    {:else}
      <div class="grid">
        <div class="col">
          <WithdrawForm available={store.summary.principal} busy={store.withdrawal !== 'idle'} bind:amount onreview={review} />
          <Button variant="secondary" fullWidth disabled iconLeft={Lock}>Cash out to Naira — coming soon</Button>
        </div>
        <SavingsHistory movements={store.movements} />
      </div>
    {/if}
  {/if}
</div>

<Modal bind:open={confirmOpen} title="Confirm withdrawal" dismissible={store.withdrawal === 'idle'}>
  {#if reviewing !== null}
    <p class="preview">You withdraw <strong class="tabular">{formatMoney(reviewing)}</strong> USDC to your Amana balance. Savings after: <strong class="tabular">{formatMoney(Math.max(0, store.summary.principal - reviewing))}</strong> USDC.</p>
  {/if}
  {#snippet actions()}
    <Button variant="secondary" disabled={store.withdrawal !== 'idle'} onclick={() => (confirmOpen = false)}>Cancel</Button>
    <Button loading={store.withdrawal === 'submitting'} onclick={confirm}>Confirm withdrawal</Button>
  {/snippet}
</Modal>

<style>
  .savings { display: flex; flex-direction: column; gap: var(--space-4); }
  .edu { display: flex; align-items: flex-start; gap: var(--space-2); font-size: 14px; color: var(--text-secondary); }
  .edu :global(svg) { flex: none; color: var(--color-primary-600); }
  .grid { display: grid; gap: var(--space-4); align-items: start; }
  .col { display: flex; flex-direction: column; gap: var(--space-4); }
  .pending { display: flex; align-items: center; gap: 10px; padding: var(--space-3) 14px; font-size: 14px; background: var(--color-info-50); color: var(--color-info-700); border-radius: var(--radius-btn); }
  .dot { width: 12px; height: 12px; flex: none; border-radius: var(--radius-full); background: var(--color-info-700); animation: pulse var(--duration-loop) ease-in-out infinite; }
  .preview { padding: var(--space-3) 14px; background: var(--color-money-bg); border-radius: var(--radius-btn); color: var(--text-primary); }
  @keyframes pulse { 50% { opacity: 0.6; } }
  @media (prefers-reduced-motion: reduce) { .dot { animation: none; } }
  @media (min-width: 640px) { .grid { grid-template-columns: 1fr 1fr; } }
  @media (min-width: 1024px) { .grid { grid-template-columns: 380px 1fr; gap: var(--space-6); } }
</style>
