<script lang="ts">
  import { Card, Timeline } from '$lib/components/ui';
  import type { TimelineEvent } from '$lib/components/ui/Timeline.svelte';
  import { formatDateTime } from '$lib/utils/format';
  import type { InvoiceDetail } from './invoices';
  let { invoice }: { invoice: InvoiceDetail } = $props();
  const events = $derived<TimelineEvent[]>([
    { status: 'Created', time: formatDateTime(invoice.createdAt) },
    ...(invoice.fundedAt ? [{ status: 'Funded' as const, time: formatDateTime(invoice.fundedAt), note: 'Payment received' }] : []),
    ...(invoice.releasedAt ? [{ status: 'Released' as const, time: formatDateTime(invoice.releasedAt), note: 'Split sent' }] : []),
    ...(invoice.cancelledAt ? [{ status: 'Cancelled' as const, time: formatDateTime(invoice.cancelledAt) }] : [])
  ]);
</script>

<Card padding="md" as="section" aria-labelledby="hist-title">
  <h2 id="hist-title" class="text-h3">History</h2>
  <Timeline {events} />
</Card>

<style>h2 { margin: 0 0 16px; }</style>
