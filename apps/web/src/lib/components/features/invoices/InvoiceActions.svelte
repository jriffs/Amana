<script lang="ts">
  import { Button, Card, toast } from '$lib/components/ui';
  import StatusNote from './StatusNote.svelte';
  import { routes } from '$lib/config/navigation';
  import Copy from '@lucide/svelte/icons/copy';
  import Share2 from '@lucide/svelte/icons/share-2';
  import Lock from '@lucide/svelte/icons/lock';
  import CircleX from '@lucide/svelte/icons/circle-x';
  import type { InvoiceDetail } from './invoices';

  /** What the freelancer can do depends on status. Funded and Cancelled are read-only. Cancel exists only on Created. */
  let { invoice, oncancel }: { invoice: InvoiceDetail; oncancel: () => void } = $props();

  async function copyLink() {
    try { await navigator.clipboard.writeText(invoice.payLink); toast.success('Payment link copied'); }
    catch { toast.error('We couldn’t copy the link. Copy it from the Payment card instead.'); }
  }
  async function share() {
    if (typeof navigator.share !== 'function') return copyLink();
    try { await navigator.share({ title: `Amana invoice ${invoice.id}`, url: invoice.payLink }); } catch { /* dismissed */ }
  }
</script>

{#if invoice.status === 'Created'}
  <Card padding="md"><div class="stack">
    <Button size="lg" fullWidth iconLeft={Copy} onclick={copyLink}>Copy payment link</Button>
    <Button size="lg" fullWidth variant="secondary" iconLeft={Share2} onclick={share}>Share</Button>
    <Button size="lg" fullWidth variant="destructive" onclick={oncancel}>Cancel invoice</Button>
  </div></Card>
{:else if invoice.status === 'Funded'}
  <StatusNote tone="info" icon={Lock} title="Waiting for your client to release">Your funds are held safely until the work is released.</StatusNote>
{:else if invoice.status === 'Released'}
  <Card padding="md"><Button size="lg" fullWidth variant="secondary" href={routes.savings}>View savings</Button></Card>
{:else}
  <StatusNote tone="neutral" icon={CircleX} title="This invoice was cancelled">It no longer accepts payments.</StatusNote>
{/if}

<style>.stack { display: flex; flex-direction: column; gap: 12px; }</style>
