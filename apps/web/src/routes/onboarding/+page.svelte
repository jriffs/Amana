<script lang="ts">
  import { goto } from '$app/navigation';
  import { wallet } from '$lib/wallet.svelte';

  let busy = $state(false);
  let err = $state<string | null>(null);

  async function create() {
    busy = true;
    err = null;
    try {
      await wallet.create();
      await goto('/dashboard');
    } catch (e) {
      err = e instanceof Error ? e.message : 'Create failed';
    } finally {
      busy = false;
    }
  }

  async function connect() {
    busy = true;
    err = null;
    try {
      await wallet.connect();
      await goto('/dashboard');
    } catch (e) {
      err = e instanceof Error ? e.message : 'Connect failed';
    } finally {
      busy = false;
    }
  }
</script>

<section class="card narrow">
  <h1>Your Passkey wallet</h1>
  <p>
    Create a smart account secured by your device biometrics. Fees are sponsored —
    you never need XLM.
  </p>
  <div class="actions">
    <button class="btn btn-primary" disabled={busy} onclick={create}>
      {busy ? 'Working…' : 'Create new Passkey wallet'}
    </button>
    <button class="btn btn-secondary" disabled={busy} onclick={connect}>
      I already have one
    </button>
  </div>
  {#if err}
    <p class="error-text">{err}</p>
  {/if}
</section>

<style>
  .narrow {
    max-width: 420px;
    margin: 0 auto;
  }
  h1 {
    margin: 0 0 8px;
    font-size: 24px;
  }
  p {
    color: var(--neutral-700);
    margin: 0 0 24px;
  }
  .actions {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
</style>
