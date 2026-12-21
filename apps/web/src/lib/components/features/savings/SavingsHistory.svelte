<script lang="ts">
  import { MoneyText } from '$lib/components/ui';
  import { formatDateTime } from '$lib/utils/format';
  import TrendingUp from '@lucide/svelte/icons/trending-up';
  import PiggyBank from '@lucide/svelte/icons/piggy-bank';
  import ArrowDownToLine from '@lucide/svelte/icons/arrow-down-to-line';
  import type { SavingsMovement } from './savings.service';

  let { movements }: { movements: SavingsMovement[] } = $props();

  const title = (m: SavingsMovement) =>
    m.kind === 'yield' ? 'Yield credited' : m.kind === 'withdrawal' ? 'Withdrawal' : `Auto-save from ${m.invoiceId}`;
</script>

<section class="card" aria-labelledby="history-title">
  <h2 class="text-h3" id="history-title">History</h2>
  <ul>
    {#each movements as m (m.id)}
      <li>
        <span class={['icon', m.kind === 'withdrawal' && 'out']} aria-hidden="true">
          {#if m.kind === 'yield'}<TrendingUp size={20} />{:else if m.kind === 'withdrawal'}<ArrowDownToLine size={20} />{:else}<PiggyBank size={20} />{/if}
        </span>
        <div class="what"><strong>{title(m)}</strong><span class="when">{formatDateTime(m.at)}</span></div>
        {#if m.kind === 'yield'}
          <MoneyText value={m.amount} tone="yield" showSign />
        {:else}
          <MoneyText value={m.amount} showSign={m.amount > 0} />
        {/if}
      </li>
    {/each}
  </ul>
</section>

<style>
  .card { padding: var(--space-5); background: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: var(--radius-card); box-shadow: var(--shadow-card); }
  ul { list-style: none; margin: var(--space-2) 0 0; padding: 0; }
  li { display: flex; align-items: center; gap: var(--space-3); padding: 14px 0; border-bottom: 1px solid var(--border-subtle); }
  li:last-child { border-bottom: 0; }
  .icon { display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: var(--radius-full); background: var(--color-money-bg); color: var(--color-yield-700); }
  .icon.out { background: var(--bg-subtle); color: var(--text-secondary); }
  .what { display: flex; flex-direction: column; flex: 1; min-width: 0; font-size: 15px; }
  .what strong { font-weight: 600; }
  .when { font-size: 13px; color: var(--text-tertiary); }
</style>
