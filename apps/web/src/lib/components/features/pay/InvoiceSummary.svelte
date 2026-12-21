<script lang="ts">
  import { Card, MoneyText, StatusBadge } from '$lib/components/ui';
  import type { PublicInvoice } from './pay.service';

  let { invoice, label = 'Amount due' }: { invoice: PublicInvoice; label?: string } = $props();
</script>

<Card padding="md">
  <div class="top"><span class="text-label">{label}</span><StatusBadge status={invoice.status} /></div>
  <MoneyText value={invoice.amount} size="xl" />
  <dl>
    <div><dt>To</dt><dd>{invoice.freelancerName}</dd></div>
    {#if invoice.description}<div><dt>For</dt><dd>{invoice.description}</dd></div>{/if}
    <div><dt>Invoice</dt><dd>{invoice.id}</dd></div>
  </dl>
</Card>

<style>
  .top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); margin-bottom: var(--space-2); }
  dl { display: grid; gap: var(--space-1); margin: var(--space-3) 0 0; padding-top: var(--space-3); border-top: 1px solid var(--border-subtle); font-size: 14px; }
  dl div { display: flex; gap: var(--space-2); }
  dt { color: var(--text-tertiary); font-weight: 500; flex: none; }
  dd { margin: 0; }
</style>
