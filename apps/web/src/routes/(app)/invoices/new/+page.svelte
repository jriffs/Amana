<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import { page } from '$app/state';
  import { dev } from '$app/environment';
  import { PageHeader } from '$lib/components/layout';
  import { InvoiceForm, InvoiceReview, InvoiceCreated, createInvoice, emptyDraft } from '$lib/components/features/create-invoice';
  import type { CreatedInvoice } from '$lib/components/features/create-invoice';

  type Step = 'form' | 'review' | 'success';
  const narrow = new MediaQuery('max-width: 639px');

  let step = $state<Step>('form');
  let draft = $state(emptyDraft());
  let submitting = $state(false);
  let failed = $state(false);
  let lastError = $state<string | undefined>(undefined);
  let created = $state<CreatedInvoice | null>(null);

  async function submit() {
    submitting = true;
    failed = false;
    lastError = undefined;
    try {
      created = await createInvoice(draft, dev ? page.url.searchParams.get('simulate') : null);
      step = 'success';
    } catch (e) {
      console.error('[createInvoice]', e);
      lastError = e instanceof Error ? e.message : String(e);
      failed = true;
      step = 'form';
    } finally {
      submitting = false;
    }
  }
  const onsubmit = () => (narrow.current ? (step = 'review') : submit());
  function createAnother() {
    draft = emptyDraft();
    created = null;
    failed = false;
    lastError = undefined;
    step = 'form';
  }
</script>

<PageHeader title={step === 'success' ? 'Invoice created' : step === 'review' ? 'Review invoice' : 'Create invoice'} />

{#if step === 'success' && created}
  <InvoiceCreated invoice={created} oncreateanother={createAnother} />
{:else if step === 'review'}
  <InvoiceReview {draft} {submitting} onconfirm={submit} onedit={() => (step = 'form')} />
{:else}
  <InvoiceForm bind:draft {submitting} {failed} review={narrow.current} {onsubmit} />
  {#if failed && lastError}
    <p class="err" role="alert">{lastError}</p>
  {/if}
{/if}

<style>
  .err {
    margin: 12px 0 0;
    padding: 12px 14px;
    max-width: 560px;
    font-size: 13px;
    line-height: 1.45;
    color: var(--color-danger-700, #b42318);
    background: var(--color-danger-50, #fef3f2);
    border-radius: 8px;
  }
</style>