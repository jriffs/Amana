<script lang="ts">
  import { formatMoney } from '$lib/utils/format';

  type Props = {
    value: number | string;
    size?: 'sm' | 'md' | 'lg' | 'xl';          // 16 / 20 / 28 / 32 px
    tone?: 'default' | 'yield' | 'muted';       // yield uses yield-700 (D1)
    showSign?: boolean;                         // "+" prefix, use for accrued yield
    /** Defaults: 2, or 4 when tone="yield" (D5). Only pass 4 for accrued yield. */
    decimals?: 2 | 4;
    /** Currency code beside the number in label style. Pass false to hide. */
    currency?: string | false;
    class?: string;
  };
  let { value, size = 'md', tone = 'default', showSign = false, decimals, currency = 'USDC', class: klass = '' }: Props = $props();
  const text = $derived(formatMoney(value, decimals ?? (tone === 'yield' ? 4 : 2), { sign: showSign }));
</script>

<span class="money {size} {tone} {klass}"><span class="amount">{text}</span>{#if currency}<span class="code">{currency}</span>{/if}</span>

<style>
  .money { display: inline-flex; align-items: baseline; gap: 6px; font-variant-numeric: tabular-nums; font-feature-settings: 'tnum' 1; }
  .amount { font-weight: 600; line-height: 1.2; }
  .sm .amount { font-size: 16px; } .md .amount { font-size: 20px; } .lg .amount { font-size: 28px; } .xl .amount { font-size: 32px; }
  .code { font-size: 13px; font-weight: 500; letter-spacing: 0.01em; color: var(--text-tertiary); }
  .yield .amount { color: var(--color-yield-700); }
  .muted .amount { color: var(--text-tertiary); }
</style>
