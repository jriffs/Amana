<script lang="ts">
  import { Button, Input, MoneyText } from '$lib/components/ui';
  import { formatMoney } from '$lib/utils/format';

  type Props = {
    /** USDC available to withdraw. */
    available: number;
    /** A withdrawal is already in progress: the form is locked. */
    busy?: boolean;
    amount?: string;
    /** Called with a valid amount when the person taps Withdraw. */
    onreview: (amount: number) => void;
  };
  let { available, busy = false, amount = $bindable(''), onreview }: Props = $props();

  let touched = $state(false);
  const numeric = $derived(Number(amount.replace(/,/g, '')) || 0);
  const error = $derived.by(() => {
    if (!touched || amount === '') return undefined;
    if (numeric <= 0) return 'Enter an amount above 0.00';
    if (numeric > available) return 'That’s more than your available savings';
    return undefined;
  });
  const valid = $derived(amount !== '' && numeric > 0 && numeric <= available);

  function submit(e: SubmitEvent) {
    e.preventDefault();
    touched = true;
    if (valid && !busy) onreview(numeric);
  }
  function useMax() { amount = available.toFixed(2); touched = true; }
</script>

<form class="card" onsubmit={submit} novalidate>
  <h2 class="text-h3">Withdraw</h2>
  <div class="field">
    <Input label="Amount" variant="money" bind:value={amount} {error} disabled={busy} placeholder="0.00" onblur={() => (touched = true)} />
    <div class="avail">
      <span class="small">Available <MoneyText value={available} size="sm" /></span>
      <Button variant="ghost" size="sm" disabled={busy || available <= 0} onclick={useMax}>Max</Button>
    </div>
  </div>
  <p class="preview small">To: <strong>Your Amana balance</strong> · available to spend right away</p>
  <Button type="submit" fullWidth disabled={!valid || busy}>Withdraw</Button>
</form>

<style>
  .card { display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-5); background: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: var(--radius-card); box-shadow: var(--shadow-card); }
  .field { display: flex; flex-direction: column; gap: var(--space-1); }
  .avail { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); }
  .small { font-size: 14px; color: var(--text-secondary); }
  .preview { padding: var(--space-3) 14px; background: var(--color-money-bg); border-radius: var(--radius-btn); color: var(--text-primary); }
</style>
