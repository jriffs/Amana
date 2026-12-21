<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { dev } from '$app/environment';
  import { PageHeader } from '$lib/components/layout';
  import { Button, EmptyState, ErrorState, StatCard } from '$lib/components/ui';
  import { MetricCard, RecentInvoices, SavingsSnapshot, loadDashboard, summarise } from '$lib/components/features/dashboard';
  import type { DashboardData, Simulate } from '$lib/components/features/dashboard';
  import { routes } from '$lib/config/navigation';
  import Plus from '@lucide/svelte/icons/plus';
  import TrendingUp from '@lucide/svelte/icons/trending-up';

  let status = $state<'loading' | 'error' | 'ready'>('loading');
  let data = $state<DashboardData | null>(null);
  const summary = $derived(summarise(data?.invoices ?? []));
  const isEmpty = $derived(status === 'ready' && (data?.invoices.length ?? 0) === 0);
  const loading = $derived(status === 'loading');

  async function load() {
    status = 'loading';
    try {
      data = await loadDashboard(dev ? (page.url.searchParams.get('state') as Simulate) : null);
      status = 'ready';
    } catch {
      status = 'error';
    }
  }
  onMount(load);
</script>

<PageHeader title="Dashboard">
  {#snippet action()}<Button href={routes.newInvoice} iconLeft={Plus}>Create invoice</Button>{/snippet}
</PageHeader>

{#if status === 'error'}
  <ErrorState onretry={load} />
{:else}
  <div class="dash" aria-busy={loading || undefined}>
    <div class="stats">
      <StatCard label="Liquid balance" value={data?.balances.liquid ?? 0} valueSize="xl" {loading} />
      <StatCard label="Savings" value={data?.balances.savings ?? 0} yieldAmount={data?.balances.savingsYield ?? 0} icon={TrendingUp} valueSize="xl" {loading} />
      <MetricCard label="Active invoices" value={summary.activeTotal} note="{summary.activeCount} {summary.activeCount === 1 ? 'invoice' : 'invoices'}" {loading} />
      <MetricCard label="Estimated yield this period" value={summary.accruedYield} tone="yield" {loading} />
    </div>

    {#if isEmpty}
      <EmptyState illustration="empty-dashboard" title="You’re ready" description="Create your first invoice to get paid.">
        {#snippet action()}<Button href={routes.newInvoice} iconLeft={Plus}>Create invoice</Button>{/snippet}
      </EmptyState>
    {:else}
      <div class="lower">
        <RecentInvoices invoices={summary.recent} {loading} />
        <SavingsSnapshot lifetimeYield={data?.balances.lifetimeYield ?? 0} {loading} />
      </div>
    {/if}
  </div>
{/if}

<style>
  .dash { display: flex; flex-direction: column; gap: 16px; }
  .stats { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .lower { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: start; }
  @media (min-width: 640px) { .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (min-width: 1024px) { .stats { grid-template-columns: repeat(4, minmax(0, 1fr)); } .lower { grid-template-columns: minmax(0, 1fr) 320px; } }
</style>
