<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import { page } from '$app/state';
  import { dev } from '$app/environment';
  import { PageHeader } from '$lib/components/layout';
  import { InvoiceForm, InvoiceReview, InvoiceCreated, createInvoice, emptyDraft } from '$lib/components/features/create-invoice';
  import type { CreatedInvoice } from '$lib/components/features/create-invoice';

  type Step = 'form' | 'review' | 'success';
  // Below 640 px the form goes through a review step; wider screens create straight from the form.
  const narrow = new MediaQuery('max-width: 639px');

  let step = $state<Step>('form');
  let draft = $state(emptyDraft());
  let submitting = $state(false);
  let failed = $state(false);
  let created = $state<CreatedInvoice | null>(null);

  async function submit() {
    submitting = true; failed = false;
    try {
      created = await createInvoice(draft, dev ? page.url.searchParams.get('simulate') : null);
      step = 'success';
    } catch {
      failed = true; step = 'form'; // show the error above the form, fields stay filled
    } finally {
      submitting = false;
    }
  }
  const onsubmit = () => (narrow.current ? (step = 'review') : submit());
  function createAnother() { draft = emptyDraft(); created = null; failed = false; step = 'form'; }
</script>

<PageHeader title={step === 'success' ? 'Invoice created' : step === 'review' ? 'Review invoice' : 'Create invoice'} />

{#if step === 'success' && created}
  <InvoiceCreated invoice={created} oncreateanother={createAnother} />
{:else if step === 'review'}
  <InvoiceReview {draft} {submitting} onconfirm={submit} onedit={() => (step = 'form')} />
{:else}
  <InvoiceForm bind:draft {submitting} {failed} review={narrow.current} {onsubmit} />
{/if}
