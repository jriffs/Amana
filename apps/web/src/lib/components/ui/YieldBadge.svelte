<script lang="ts">
  import { formatMoney } from '$lib/utils/format';
  /** Accrued yield in USDC. Always 4 decimals (D5). */
  let { amount }: { amount: number | string } = $props();
</script>

<span class="yield">+{formatMoney(amount, 4)} USDC earned</span>

<style>
  .yield { display: inline-flex; padding: 4px 12px; border-radius: var(--radius-full); background: var(--color-money-bg);
    color: var(--color-yield-700); font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
</style>
