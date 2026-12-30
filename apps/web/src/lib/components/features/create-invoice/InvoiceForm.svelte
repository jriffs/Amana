<script lang="ts">
  import { Button, Input, SaveRatioControl } from "$lib/components/ui";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import CircleAlert from "@lucide/svelte/icons/circle-alert";
  import Plus from "@lucide/svelte/icons/plus";
  import Trash2 from "@lucide/svelte/icons/trash-2";
  import {
    DESCRIPTION_MAX,
    parseAmount,
    type InvoiceDraft, REVIEW_WINDOWS } from "./createInvoice";

  type Props = {
    draft: InvoiceDraft;
    submitting?: boolean;
    failed?: boolean;
    /** Mobile goes to the review step first. */ review?: boolean;
    onsubmit: () => void;
  };
  let {
    draft = $bindable(),
    submitting = false,
    failed = false,
    review = false,
    onsubmit,
  }: Props = $props();

  let amountTouched = $state(false);
  let advanced = $state(false);
  const amount = $derived(parseAmount(draft.amount));
  const amountError = $derived(
    amountTouched && amount <= 0 ? "Enter an amount above 0.00" : undefined,
  );
  const descError = $derived(
    draft.description.length > DESCRIPTION_MAX
      ? "Keep the description to 80 characters or fewer"
      : undefined,
  );
  const maxError = $derived(
    draft.autoReleaseEnabled &&
      draft.autoReleaseMaxUsd.trim() &&
      !(parseAmount(draft.autoReleaseMaxUsd) > 0)
      ? "Enter an amount above 0.00, or leave it empty"
      : undefined,
  );
  const needsMilestone = $derived(
    draft.autoReleaseEnabled && !draft.milestones.some((m) => m.title.trim()),
  );
  const invalid = $derived(
    amount <= 0 || !!descError ||  !!maxError || needsMilestone,
  );

  function addMilestone() {
    draft.milestones = [...draft.milestones, { title: "", description: "" }];
  }

  function removeMilestone(i: number) {
    draft.milestones = draft.milestones.filter((_, idx) => idx !== i);
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    amountTouched = true;
    if (!invalid && !submitting) onsubmit();
  }
</script>

<form class="form" onsubmit={submit} novalidate>
  {#if failed}
    <p class="notice" role="alert">
      <CircleAlert size={16} strokeWidth={2} aria-hidden="true" />We couldn’t
      create this invoice. Nothing was charged. Try again.
    </p>
  {/if}
  <Input
    label="Amount"
    variant="money"
    bind:value={draft.amount}
    placeholder="0.00"
    helper="Invoices are in USDC."
    error={amountError}
    disabled={submitting}
    onblur={() => (amountTouched = true)}
  />
  <SaveRatioControl
    {amount}
    bind:value={draft.saveRatio}
    disabled={submitting}
  />
  <Input
    label="Description (optional)"
    bind:value={draft.description}
    maxlength={DESCRIPTION_MAX}
    counter
    error={descError}
    disabled={submitting}
  />
  <Input
    label="Client note (optional)"
    bind:value={draft.clientNote}
    placeholder="For example, the client’s name"
    disabled={submitting}
  />
  <section class="ms">
    <div class="ms-head">
      <h3 class="ms-title">Milestones (optional)</h3>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onclick={addMilestone}
        disabled={submitting}
      >
        <Plus size={16} /> Add
      </Button>
    </div>
    {#each draft.milestones as m, i}
      <div class="ms-row">
        <Input
          label={`Milestone ${i + 1}`}
          bind:value={m.title}
          placeholder="e.g. Landing page redesign"
          disabled={submitting}
        />
        <Input
          label="Details (optional)"
          bind:value={m.description}
          placeholder="Acceptance criteria"
          disabled={submitting}
        />
        <button
          type="button"
          class="ms-del"
          onclick={() => removeMilestone(i)}
          disabled={submitting}
          aria-label="Remove milestone"
        >
          <Trash2 size={16} />
        </button>
      </div>
    {/each}

    <label class="chk">
      <input
        type="checkbox"
        bind:checked={draft.autoReleaseEnabled}
        disabled={submitting}
      />
      Enable optional auto-release after review window (AI-assisted; client can always
      release manually)
    </label>
    {#if draft.autoReleaseEnabled}
      <label class="window">
        Review window
        <select bind:value={draft.reviewWindowMinutes} disabled={submitting}>
          {#each REVIEW_WINDOWS as o}<option value={o.value}>{o.label}</option>{/each}
        </select>
      </label>
      <Input
        label="Auto-release max (USDC, optional)"
        bind:value={draft.autoReleaseMaxUsd}
        placeholder="e.g. 500"
        error={maxError}
        disabled={submitting}
      />
      {#if needsMilestone}<p class="adv-body" role="alert">
          Add at least one milestone to use auto-release.
        </p>{/if}
    {/if}
  </section>
  <Button
    type="submit"
    size="lg"
    fullWidth
    loading={submitting}
    disabled={invalid && !submitting}
  >
    {submitting
      ? "Creating invoice"
      : review
        ? "Review invoice"
        : "Create invoice"}
  </Button>
</form>

<style>
  .window { display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
  .window select { min-height: 44px; padding: 0 12px; font: inherit; background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-input); }
  .form {
    display: flex;
    flex-direction: column;
    gap: 24px;
    max-width: 560px;
  }
  .notice {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    margin: 0;
    padding: 12px 14px;
    font-size: 14px;
    line-height: 1.45;
    background: var(--color-error-50);
    color: var(--color-error-700);
    border-radius: var(--radius-btn);
  }
  .notice :global(svg) {
    flex: none;
    margin-top: 2px;
  }
  .adv {
    border-top: 1px solid var(--border-subtle);
  }
  .adv-toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    min-height: 44px;
    padding: 0;
    background: none;
    border: 0;
    font: inherit;
    font-size: 15px;
    font-weight: 500;
    color: var(--text-secondary);
    cursor: pointer;
    border-radius: var(--radius-input);
  }
  .adv-toggle :global(svg) {
    transition: transform var(--duration-fast) var(--ease);
  }
  .adv-toggle[aria-expanded="true"] :global(svg) {
    transform: rotate(180deg);
  }
  .adv-body {
    margin: 0 0 12px;
    font-size: 14px;
    color: var(--text-secondary);
  }
  @media (prefers-reduced-motion: reduce) {
    .adv-toggle :global(svg) {
      transition: none;
    }
  }
</style>
