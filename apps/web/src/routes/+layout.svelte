<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { wallet } from '$lib/wallet.svelte';
  import { shortAddress } from '$lib/passkey';

  let { children } = $props();

  onMount(() => {
    wallet.init();
  });
</script>

<div class="shell">
  <header class="top">
    <a href="/" class="logo">Amana</a>
    <nav>
      {#if wallet.connected}
        <a href="/dashboard">Dashboard</a>
        <a href="/invoices">Invoices</a>
        <a href="/savings">Savings</a>
        <span class="addr" title={wallet.address ?? ''}>
          {shortAddress(wallet.address ?? '')}
        </span>
      {:else}
        <a href="/onboarding">Start</a>
      {/if}
    </nav>
  </header>
  <main>
    {@render children()}
  </main>
</div>

<style>
  .shell {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 24px;
    background: var(--white);
    border-bottom: 1px solid var(--neutral-100);
  }
  .logo {
    font-weight: 700;
    font-size: 20px;
    color: var(--primary-900);
    letter-spacing: -0.02em;
  }
  nav {
    display: flex;
    align-items: center;
    gap: 20px;
    font-size: 14px;
    font-weight: 500;
  }
  nav a {
    color: var(--neutral-700);
  }
  nav a:hover {
    color: var(--primary-600);
  }
  .addr {
    font-family: ui-monospace, monospace;
    font-size: 12px;
    color: var(--neutral-500);
    background: var(--neutral-100);
    padding: 4px 10px;
    border-radius: 9999px;
  }
  main {
    flex: 1;
    padding: 32px 24px;
    max-width: 960px;
    width: 100%;
    margin: 0 auto;
  }
</style>
