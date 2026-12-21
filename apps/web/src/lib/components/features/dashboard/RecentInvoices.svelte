<script lang="ts">
  import { Button, Card, MoneyText, Skeleton, StatusBadge, YieldBadge } from '$lib/components/ui';
  import { routes } from '$lib/config/navigation';
  import { formatDate } from '$lib/utils/format';
  import type { Invoice } from '$lib/types';

  /** Up to 5 invoices. Table-style rows from 1024 px, stacked rows below. */
  let { invoices, loading = false }: { invoices: Invoice[]; loading?: boolean } = $props();
</script>

<Card padding="sm" as="section" aria-labelledby="recent-title" aria-busy={loading || undefined}>
  <div class="head">
    <h2 id="recent-title" class="text-h3">Recent invoices</h2>
    <Button variant="ghost" size="sm" href={routes.invoices}>View all</Button>
  </div>
  {#if loading}
    <div class="skeletons">{#each Array(4) as _}<Skeleton variant="text" lines={2} />{/each}</div>
  {:else}
    <ul class="list">
      {#each invoices as inv (inv.id)}
        <li>
          <a class="row" href={routes.invoice(inv.id)}>
            <span class="info"><b>{inv.id}</b><small>{inv.description ?? 'No description'} · {formatDate(inv.createdAt)}</small></span>
            <span class="meta">
              <span class="status"><StatusBadge status={inv.status} /></span>
              <span class="ratio">{inv.saveRatio}% saved</span>
            </span>
            <span class="amt">
              <MoneyText value={inv.amount} size="sm" />
              {#if inv.status === 'Funded' && inv.accruedYield}<YieldBadge amount={inv.accruedYield} />{/if}
            </span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</Card>

<style>
  .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
  .skeletons { display: flex; flex-direction: column; gap: 20px; padding: 12px 0; }
  .list { list-style: none; margin: 0; padding: 0; }
  li + li { border-top: 1px solid var(--border-subtle); }
  .row { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; align-items: center; padding: 12px 0; min-height: 44px; color: inherit; text-decoration: none; border-radius: var(--radius-input); }
  .row:hover { background: var(--bg-subtle); }
  .info { display: flex; flex-direction: column; min-width: 0; } .info b { font-weight: 600; }
  small { font-size: 14px; color: var(--text-secondary); }
  .meta { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 14px; color: var(--text-secondary); }
  .amt { grid-row: 1; grid-column: 2; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
  @media (min-width: 1024px) {
    .row { grid-template-columns: minmax(0, 1fr) 130px 100px 190px; gap: 16px; padding: 12px 8px; min-height: 72px; }
    .meta { display: contents; }
    .amt { grid-row: auto; grid-column: auto; }
  }
</style>
