<script lang="ts">
  import { Card, StatusBadge } from '$lib/components/ui';
  import { formatDateTime } from '$lib/utils/format';
  import { lastUpdated, type InvoiceDetail } from './invoices';
  let { invoice }: { invoice: InvoiceDetail } = $props();
</script>

<Card padding="md">
  <div class="head"><h2 class="text-h1">{invoice.id}</h2><StatusBadge status={invoice.status} /></div>
  {#if invoice.description}<p class="desc">{invoice.description}</p>{/if}
  <p class="upd">Last updated {formatDateTime(lastUpdated(invoice))}</p>
</Card>

<style>
  .head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; } h2 { margin: 0; }
  .desc { margin: 8px 0 0; } .upd { margin: 8px 0 0; font-size: 13px; color: var(--text-secondary); }
</style>
