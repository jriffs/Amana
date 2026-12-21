<script lang="ts">
  import { Card, MoneyText, Skeleton } from '$lib/components/ui';
  import YieldTick from './YieldTick.svelte';

  /** Dashboard metric that StatCard cannot show: yield-toned 4-decimal amounts and a plain-text note. */
  type Props = { label: string; value: number; tone?: 'default' | 'yield'; note?: string; loading?: boolean };
  let { label, value, tone = 'default', note, loading = false }: Props = $props();
</script>

<Card padding="md">
  <div class="metric" aria-busy={loading || undefined}>
    <span class="label">{label}</span>
    {#if loading}
      <Skeleton variant="stat" />
    {:else}
      {#if tone === 'yield'}<YieldTick {value} />{:else}<MoneyText {value} size="xl" />{/if}
      {#if note}<span class="note">{note}</span>{/if}
    {/if}
  </div>
</Card>

<style>
  .metric { display: flex; flex-direction: column; gap: 8px; }
  .label { font-size: 13px; font-weight: 500; color: var(--text-tertiary); }
  .note { font-size: 14px; color: var(--text-secondary); }
</style>
