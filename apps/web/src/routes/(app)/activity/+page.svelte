<script lang="ts">
  import { onMount } from 'svelte';
  import { dev } from '$app/environment';
  import { page } from '$app/state';
  import { PageHeader } from '$lib/components/layout';
  import { Button, Card, EmptyState, ErrorState, Skeleton, Tabs } from '$lib/components/ui';
  import { ActivityList, ActivityStore, type ActivityMock } from '$lib/components/features/activity';
  import { routes } from '$lib/config/navigation';

  const store = new ActivityStore();
  // Dev only: /activity?mock=empty | error | slow
  const mock = dev ? ((page.url.searchParams.get('mock') as ActivityMock) ?? undefined) : undefined;
  const tabs = $derived([
    { id: 'all', label: 'All', count: store.counts.all },
    { id: 'invoice', label: 'Invoices', count: store.counts.invoice },
    { id: 'savings', label: 'Savings', count: store.counts.savings }
  ]);

  onMount(() => { void store.load(mock); });
</script>

<PageHeader title="Activity" />

<div class="activity">
  {#if store.status === 'loading'}
    <div class="stack" aria-busy="true" role="status" aria-label="Loading activity">
      <div class="tabsk"><Skeleton variant="block" height={44} width={64} /><Skeleton variant="block" height={44} width={96} /><Skeleton variant="block" height={44} width={88} /></div>
      <Card padding="md"><Skeleton variant="row" /><Skeleton variant="row" /><Skeleton variant="row" /><Skeleton variant="row" /><Skeleton variant="row" /></Card>
    </div>
  {:else if store.status === 'error'}
    <ErrorState onretry={() => store.load(mock)} />
  {:else}
    <Tabs {tabs} bind:value={store.filter} label="Filter activity" idPrefix="activity" />
    <div id="activity-panel" role="tabpanel" aria-labelledby="activity-tab-{store.filter}">
      {#if store.events.length === 0}
        <Card padding="lg">
          <EmptyState illustration="empty-invoices" title="No activity yet" description="Invoices and savings movements will show up here.">
            {#snippet action()}<Button href={routes.newInvoice}>Create invoice</Button>{/snippet}
          </EmptyState>
        </Card>
      {:else}
        <Card padding="md"><ActivityList events={store.visible} /></Card>
      {/if}
    </div>
  {/if}
</div>

<style>
  .activity, .stack { display: flex; flex-direction: column; gap: var(--space-4); max-width: 840px; }
  .tabsk { display: flex; gap: var(--space-2); }
</style>
