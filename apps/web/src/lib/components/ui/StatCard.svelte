<script lang="ts">
  import Card from './Card.svelte';
  import MoneyText from './MoneyText.svelte';
  import YieldBadge from './YieldBadge.svelte';
  import Skeleton from './Skeleton.svelte';
  import type { IconComponent } from '$lib/types';

  type Props = {
    label: string;
    value?: number | string;
    /** money (default) renders MoneyText; count renders a plain tabular number (e.g. Active invoices). */
    format?: 'money' | 'count';
    valueSize?: 'lg' | 'xl';   // dashboard balances use xl
    trend?: string;            // e.g. "+0.9% this week"
    icon?: IconComponent;
    yieldAmount?: number | string; // shows a YieldBadge
    loading?: boolean;
  };
  let { label, value = 0, format = 'money', valueSize = 'lg', trend, icon, yieldAmount, loading = false }: Props = $props();
</script>

<Card padding="md">
  <div class="stat" aria-busy={loading || undefined}>
    <div class="head"><span class="label">{label}</span>{#if icon}{@const I = icon}<I size={16} aria-hidden="true" />{/if}</div>
    {#if loading}
      <Skeleton variant="stat" />
    {:else}
      {#if format === 'count'}<span class="count tabular">{value}</span>{:else}<MoneyText {value} size={valueSize} />{/if}
      {#if trend}<span class="trend">{trend}</span>{/if}
      {#if yieldAmount !== undefined}<div><YieldBadge amount={yieldAmount} /></div>{/if}
    {/if}
  </div>
</Card>

<style>
  .stat { display: flex; flex-direction: column; gap: 8px; }
  .head { display: flex; justify-content: space-between; align-items: center; color: var(--text-tertiary); }
  .label { font-size: 13px; font-weight: 500; }
  .count { font-size: 28px; font-weight: 600; line-height: 1.2; }
  .trend { font-size: 13px; font-weight: 500; color: var(--color-yield-700); }
</style>
