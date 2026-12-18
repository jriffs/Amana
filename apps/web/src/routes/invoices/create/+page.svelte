<script lang="ts">
  import { goto } from '$app/navigation';
  import { wallet } from '$lib/wallet.svelte';
  import { simCreateInvoice, parseUsdc } from '$lib/amanaClient';

  let amount = $state('100');
  let saveBps = $state(2000); // 20%
  let description = $state('');
  let result = $state<{ invoiceId: number; claimSecret: string; muxedId: number } | null>(null);
  let err = $state<string | null>(null);

  function create() {
    err = null;
    if (!wallet.address) {
      err = 'Connect a Passkey wallet first';
      return;
    }
    try {
      const amt = parseUsdc(amount);
      if (amt <= 0n) throw new Error('Enter a positive amount');
      result = simCreateInvoice({
        freelancer: wallet.address,
        amount: amt,
        saveBps,
        description
      });
    } catch (e) {
      err = e instanceof Error ? e.message : 'Create failed';
    }
  }

  function copy(text: string) {
    navigator.clipboard?.writeText(text);
  }
</script>

{#if !wallet.connected}
  <div class="card">
    <p>You need a Passkey wallet to create invoices.</p>
    <a class="btn btn-primary" href="/onboarding">Onboarding</a>
  </div>
{:else if result}
  <div class="card">
    <h1>Invoice created</h1>
    <p>Share the payment link with your client. Keep the claim secret safe.</p>
    <div class="field">
      <label>Payment link</label>
      <div class="row">
        <code class="mono">/pay/{result.muxedId}</code>
        <button class="btn btn-secondary" type="button" onclick={() => copy(`${location.origin}/pay/${result!.muxedId}`)}>
          Copy
        </button>
      </div>
    </div>
    <div class="field">
      <label>Claim secret (client release)</label>
      <div class="row">
        <code class="mono secret">{result.claimSecret}</code>
        <button class="btn btn-secondary" type="button" onclick={() => copy(result!.claimSecret)}>
          Copy
        </button>
      </div>
    </div>
    <div class="actions">
      <a class="btn btn-primary" href="/invoices/{result.invoiceId}">View invoice</a>
      <a class="btn btn-secondary" href="/pay/{result.muxedId}">Open as client</a>
    </div>
  </div>
{:else}
  <div class="card narrow">
    <h1>Create invoice</h1>
    <div class="field">
      <label for="amount">Amount (USDC)</label>
      <input id="amount" type="text" bind:value={amount} placeholder="100.00" />
    </div>
    <div class="field">
      <label for="save">Save to yield on release (%)</label>
      <input
        id="save"
        type="number"
        min="0"
        max="100"
        value={saveBps / 100}
        oninput={(e) => (saveBps = Math.round(Number(e.currentTarget.value) * 100))}
      />
    </div>
    <div class="field">
      <label for="desc">Description</label>
      <input id="desc" type="text" bind:value={description} placeholder="Logo design" />
    </div>
    {#if err}
      <p class="error-text">{err}</p>
    {/if}
    <button class="btn btn-primary" type="button" onclick={create}>Create invoice</button>
  </div>
{/if}

<style>
  .narrow {
    max-width: 440px;
  }
  h1 {
    margin: 0 0 20px;
    font-size: 24px;
  }
  .row {
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .mono {
    font-family: ui-monospace, monospace;
    font-size: 13px;
    background: var(--neutral-100);
    padding: 10px 12px;
    border-radius: 8px;
    flex: 1;
    word-break: break-all;
  }
  .secret {
    font-size: 11px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 20px;
  }
</style>
