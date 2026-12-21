<script lang="ts">
  import { onMount } from 'svelte';
  import { MoneyText } from '$lib/components/ui';

  /** Accrued yield that refreshes while an invoice is Funded. A new value cross-fades in over 250 ms (Section 6);
   *  reduced motion swaps instantly. Feed it at most one new value every 5 s and stop while the tab is hidden. */
  let { value, size = 'xl' }: { value: number; size?: 'sm' | 'md' | 'lg' | 'xl' } = $props();
  let ready = $state(false);
  onMount(() => (ready = true)); // no animation on first paint
</script>

{#key value}<span class={['tick', ready && 'on']}><MoneyText {value} {size} tone="yield" showSign /></span>{/key}

<style>
  .tick { display: inline-flex; }
  .on { animation: tick var(--duration-base) var(--ease); }
  @keyframes tick { from { opacity: 0.4; } to { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .on { animation: none; } }
</style>
