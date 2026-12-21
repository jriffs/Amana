<script lang="ts">
  import { Card, MoneyText, Skeleton, StatusBadge, YieldBadge } from '$lib/components/ui';
  import { routes } from '$lib/config/navigation';
  import { formatDate } from '$lib/utils/format';
  import type { Invoice } from '$lib/types';

  /** Table-style rows from 1024 px, stacked rows below. Never shows the claim secret. */
  let { invoices, loading = false }: { invoices: Invoice[]; loading?: boolean } = $props();
</script>

<Card padding="sm" aria-busy={loading || undefined}>
  <div class="cols" aria-hidden="true"><span>Invoice</span><span>Status</span><span>Save ratio</span><span>Created</span><span class="r">Amount</span></div>
  {#if loading}
    <div class="skeletons">{#each Array(4) as _}<Skeleton variant="text" lines={2} />{/each}</div>
  {:else}
    <ul class="list">
      {#each invoices as inv (inv.id)}
        <li>
          <a class="row" href={routes.invoice(inv.id)}>
            <span class="info"><b>{inv.id}</b><small>{inv.description ?? 'No description'}</small></span>
            <span class="meta">
              <span class="status"><StatusBadge status={inv.status} /></span>
              <span class="ratio">{inv.saveRatio}% saved</span><span class="sep" aria-hidden="true">·</span><span class="date">{formatDate(inv.createdAt)}</span>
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
  .cols { display: none; }
  .skeletons { display: flex; flex-direction: column; gap: 20px; padding: 12px 0; }
  .list { list-style: none; margin: 0; padding: 0; } li + li { border-top: 1px solid var(--border-subtle); }
  .row { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; align-items: center; padding: 12px 0; min-height: 44px; color: inherit; text-decoration: none; border-radius: var(--radius-input); }
  .row:hover { background: var(--bg-subtle); }
  .info { display: flex; flex-direction: column; min-width: 0; } .info b { font-weight: 600; } small { font-size: 14px; color: var(--text-secondary); }
  .meta { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 14px; color: var(--text-secondary); }
  .amt { grid-row: 1; grid-column: 2; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
  @media (min-width: 1024px) {
    .cols, .row { grid-template-columns: minmax(0, 1fr) 130px 100px 130px 190px; gap: 16px; padding-inline: 8px; }
    .cols { display: grid; padding-block: 8px; font-size: 13px; font-weight: 500; color: var(--text-tertiary); } .r { text-align: right; }
    .row { min-height: 72px; } .meta { display: contents; } .sep { display: none; } .amt { grid-row: auto; grid-column: auto; }
  }
</style>
