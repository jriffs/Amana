<script lang="ts">
  import { Card, CopyButton, Input } from '$lib/components/ui';
  import StatusNote from './StatusNote.svelte';
  import type { InvoiceDetail } from './invoices';

  /** Created and Funded only. The claim secret is masked until the freelancer chooses Show. */
  let { invoice }: { invoice: InvoiceDetail } = $props();
</script>

<Card padding="md" as="section" aria-labelledby="pay-title">
  <h2 id="pay-title" class="text-h3">Payment</h2>
  <div class="block">
    <span class="label" id="link-label">Payment link</span>
    <div class="line"><code class="chip" aria-labelledby="link-label">{invoice.payLink}</code><CopyButton value={invoice.payLink} label="Copy" ariaLabel="Copy payment link" /></div>
  </div>
  {#if invoice.claimSecret}
    <div class="block line secret">
      <Input label="Claim secret" variant="secret" readonly value={invoice.claimSecret} />
      <CopyButton value={invoice.claimSecret} label="Copy" ariaLabel="Copy claim secret" />
    </div>
    <StatusNote tone="warning">Share only with your client.</StatusNote>
  {/if}
</Card>

<style>
  h2 { margin: 0 0 4px; } .block { padding: 12px 0; border-top: 1px solid var(--border-subtle); }
  .label { display: block; margin-bottom: 6px; font-size: 13px; font-weight: 500; color: var(--text-secondary); }
  .line { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; } .secret { align-items: flex-end; flex-wrap: nowrap; } .secret :global(.field) { flex: 1; min-width: 0; }
  .chip { font-family: ui-monospace, Menlo, monospace; font-size: 13px; background: var(--color-neutral-100); color: var(--text-secondary); border-radius: var(--radius-input); padding: 8px 12px; word-break: break-all; }
</style>
