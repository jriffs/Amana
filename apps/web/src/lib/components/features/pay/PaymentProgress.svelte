<script lang="ts">
  import { Card } from '$lib/components/ui';
  import Check from '@lucide/svelte/icons/check';
  import { formatMoney } from '$lib/utils/format';

  let { amount }: { amount: number } = $props();
  const steps = $derived([
    { state: 'done', title: 'Payment sent', note: `${formatMoney(amount)} USDC from your wallet` },
    { state: 'current', title: 'Securing your payment', note: 'Payment is being processed — this can take a minute.' },
    { state: 'next', title: 'Held safely until release', note: '' }
  ]);
</script>

<Card padding="md">
  <h2 class="text-h3">Payment in progress</h2>
  <ol>
    {#each steps as s}
      <li aria-current={s.state === 'current' ? 'step' : undefined}>
        <span class="mark {s.state}" aria-hidden="true">
          {#if s.state === 'done'}<Check size={16} strokeWidth={2.5} />{:else if s.state === 'current'}<span class="dot"></span>{/if}
        </span>
        <span class="text"><strong class={s.state === 'current' ? 'strong' : ''}>{s.title}</strong>{#if s.note}<span class="note">{s.note}</span>{/if}</span>
      </li>
    {/each}
  </ol>
</Card>

<style>
  ol { list-style: none; margin: var(--space-4) 0 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-4); }
  li { display: flex; align-items: center; gap: var(--space-3); }
  .mark { display: grid; place-items: center; flex: none; width: 28px; height: 28px; border-radius: var(--radius-full); }
  .done { background: var(--color-success-50); color: var(--color-success-700); }
  .current { background: var(--color-primary-600); }
  .next { background: var(--bg-subtle); }
  .dot { width: 10px; height: 10px; border-radius: var(--radius-full); background: #fff; animation: pulse var(--duration-loop) ease-in-out infinite; }
  .text { display: flex; flex-direction: column; font-size: 15px; }
  strong { font-weight: 500; } strong.strong { font-weight: 600; }
  .note { font-size: 13px; color: var(--text-secondary); }
  @keyframes pulse { 50% { opacity: 0.6; } }
  @media (prefers-reduced-motion: reduce) { .dot { animation: none; } }
</style>
