<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Card, CopyButton, Input, MoneyText } from '$lib/components/ui';
  import { StatusRing, SuccessMark } from '$lib/components/features/onboarding';
  import { routes } from '$lib/config/navigation';
  import { formatMoney } from '$lib/utils/format';
  import type { CreatedInvoice } from './createInvoice';

  /** Success screen. The claim secret lives only in this component's props: never in the URL, storage, a toast or a log. */
  type Props = { invoice: CreatedInvoice; oncreateanother: () => void };
  let { invoice, oncreateanother }: Props = $props();
  let heading: HTMLHeadingElement | undefined = $state();
  onMount(() => heading?.focus({ preventScroll: true }));
</script>

<div class="done">
  <div class="top">
    <StatusRing><SuccessMark /></StatusRing>
    <div class="text">
      <h2 class="text-h1" tabindex="-1" bind:this={heading}>Invoice created</h2>
      <p>Send the payment link to your client. They’ll pay in one step.</p>
    </div>
  </div>

  <div class="body">
    <Card padding="md">
      <div class="head"><b>{invoice.id}</b><MoneyText value={invoice.amount} size="sm" /></div>
      <p class="sub">{invoice.description ? `${invoice.description} · ` : ''}{invoice.saveRatio}% auto-save · {formatMoney(invoice.amount * (100 - invoice.saveRatio) / 100)} USDC liquid</p>

      <div class="field">
        <span class="label" id="link-label">Payment link</span>
        <div class="line"><code class="chip" aria-labelledby="link-label">{invoice.payLink}</code><CopyButton value={invoice.payLink} label="Copy" /></div>
      </div>
      <div class="field">
        <div class="line secret">
          <Input label="Claim secret" variant="secret" readonly value={invoice.claimSecret} />
          <CopyButton value={invoice.claimSecret} label="Copy" ariaLabel="Copy claim secret" />
        </div>
      </div>
      <p class="warn">Share only with your client.</p>
    </Card>
    <div class="qr" role="img" aria-label="QR code for the payment link, coming soon">QR code</div>
  </div>

  <div class="actions">
    <Button size="lg" fullWidth href={routes.invoice(invoice.id)}>View invoice</Button>
    <Button size="lg" fullWidth variant="secondary" onclick={oncreateanother}>Create another</Button>
  </div>
</div>

<style>
  .done { display: flex; flex-direction: column; gap: 20px; max-width: 560px; }
  .top { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
  .text h2 { margin: 8px 0 0; outline: none; } .text p { margin: 8px 0 0; color: var(--text-secondary); }
  .body { display: flex; flex-direction: column; gap: 16px; align-items: stretch; }
  .head { display: flex; justify-content: space-between; align-items: baseline; }
  .sub { margin: 0 0 8px; font-size: 14px; color: var(--text-secondary); }
  .field { padding: 12px 0; border-top: 1px solid var(--border-subtle); }
  .label { display: block; margin-bottom: 6px; font-size: 13px; font-weight: 500; color: var(--text-secondary); }
  .line { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .secret { align-items: flex-end; flex-wrap: nowrap; } .secret :global(.field) { flex: 1; min-width: 0; }
  .chip { font-family: ui-monospace, Menlo, monospace; font-size: 13px; background: var(--color-neutral-100); color: var(--text-secondary); border-radius: var(--radius-input); padding: 8px 12px; word-break: break-all; }
  .warn { margin: 4px 0 0; padding: 10px 12px; font-size: 14px; background: var(--color-warning-50); color: var(--color-warning-700); border-radius: var(--radius-btn); }
  .qr { width: 160px; height: 160px; align-self: center; flex: none; display: grid; place-items: center; background: var(--bg-surface); border: 1.5px dashed var(--border);
    border-radius: var(--radius-card); font-size: 13px; color: var(--text-secondary); }
  .actions { display: flex; flex-direction: column; gap: 12px; }
  @media (min-width: 640px) {
    .done { max-width: 720px; } .body { flex-direction: row; align-items: flex-start; } .body > :global(:first-child) { flex: 1; min-width: 0; }
    .qr { align-self: flex-start; } .actions { flex-direction: row; } .actions :global(a), .actions :global(button) { flex: 1; }
  }
</style>
