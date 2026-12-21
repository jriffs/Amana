<script lang="ts">
  import { MoneyText, StatusBadge } from '$lib/components/ui';
  import { formatDateTime } from '$lib/utils/format';
  import { routes } from '$lib/config/navigation';
  import CircleDashed from '@lucide/svelte/icons/circle-dashed';
  import Lock from '@lucide/svelte/icons/lock';
  import CircleCheck from '@lucide/svelte/icons/circle-check';
  import CircleX from '@lucide/svelte/icons/circle-x';
  import TrendingUp from '@lucide/svelte/icons/trending-up';
  import PiggyBank from '@lucide/svelte/icons/piggy-bank';
  import ArrowDownToLine from '@lucide/svelte/icons/arrow-down-to-line';
  import type { ActivityEvent } from './activity.service';

  let { events }: { events: ActivityEvent[] } = $props();
  const statusIcon = { Created: CircleDashed, Funded: Lock, Released: CircleCheck, Cancelled: CircleX };
  const savingsIcon = { yield: TrendingUp, autosave: PiggyBank, withdrawal: ArrowDownToLine };
  const tone = (e: ActivityEvent) => (e.type === 'invoice' ? (e.status ?? 'Created').toLowerCase() : e.savingsKind === 'withdrawal' ? 'out' : 'in');
</script>

<ul>
  {#each events as e (e.id)}
    {@const Icon = e.type === 'invoice' ? statusIcon[e.status ?? 'Created'] : savingsIcon[e.savingsKind ?? 'yield']}
    <li>
      <svelte:element this={e.invoiceId ? 'a' : 'div'} class="row" href={e.invoiceId ? routes.invoice(e.invoiceId) : undefined}>
        <span class="icon {tone(e)}" aria-hidden="true"><Icon size={20} /></span>
        <span class="what"><strong>{e.title}</strong><span class="when">{formatDateTime(e.at)}</span></span>
        <span class="amt">
          {#if e.type === 'savings'}
            <MoneyText value={e.amount} tone={e.savingsKind === 'withdrawal' ? 'default' : 'yield'} showSign={e.amount > 0} decimals={e.savingsKind === 'yield' ? 4 : 2} />
          {:else}
            <MoneyText value={e.amount} />
            {#if e.status}<StatusBadge status={e.status} />{/if}
          {/if}
        </span>
      </svelte:element>
    </li>
  {/each}
</ul>

<style>
  ul { list-style: none; margin: 0; padding: 0; }
  li { border-bottom: 1px solid var(--border-subtle); }
  li:last-child { border-bottom: 0; }
  .row { display: flex; align-items: center; gap: var(--space-3); min-height: 64px; padding: 12px 0; color: inherit; text-decoration: none; }
  a.row:hover .what strong { color: var(--color-primary-700); }
  a.row:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; border-radius: var(--radius-btn); }
  .icon { display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: var(--radius-full); }
  .created, .out { background: var(--bg-subtle); color: var(--text-secondary); }
  .funded { background: var(--color-primary-50); color: var(--color-primary-700); }
  .released { background: var(--color-success-50); color: var(--color-success-700); }
  .cancelled { background: var(--color-error-50); color: var(--color-error-700); }
  .in { background: var(--color-money-bg); color: var(--color-yield-700); }
  .what { display: flex; flex-direction: column; flex: 1; min-width: 0; font-size: 15px; }
  .what strong { font-weight: 600; }
  .when { font-size: 13px; color: var(--text-tertiary); }
  .amt { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
</style>
