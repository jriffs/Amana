<script lang="ts">
  import { Card, MoneyText } from '$lib/components/ui';
  import { splitAmounts } from '$lib/components/features/create-invoice';
  import { formatMoney } from '$lib/utils/format';
  import type { InvoiceDetail } from './invoices';
  let { invoice }: { invoice: InvoiceDetail } = $props();
  const split = $derived(splitAmounts(invoice.amount, invoice.saveRatio));
</script>

<Card padding="md">
  <span class="label">Amount</span>
  <MoneyText value={invoice.amount} size="xl" />
  <dl>
    <div><dt>Liquid</dt><dd>{formatMoney(split.liquid)} USDC</dd></div>
    <div><dt>To savings · {invoice.saveRatio}%</dt><dd>{formatMoney(split.savings)} USDC</dd></div>
  </dl>
</Card>

<style>
  .label { display: block; font-size: 13px; font-weight: 500; color: var(--text-tertiary); }
  dl { margin: 8px 0 0; } dl div { display: flex; justify-content: space-between; padding: 10px 0; border-top: 1px solid var(--border-subtle); font-size: 14px; }
  dt { color: var(--text-secondary); } dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
</style>
