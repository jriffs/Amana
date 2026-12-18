<script lang="ts">
  import { wallet } from '$lib/wallet.svelte';
</script>

<section class="hero">
  <p class="eyebrow">Stellar · Full Orbit 2026</p>
  <h1>Cross-border freelance pay that earns while it waits.</h1>
  <p class="lead">
    Clients pay from Base or Arbitrum. Funds land in yield-bearing escrow on Stellar.
    Freelancers use Passkeys — no seed phrase, no XLM required.
  </p>
  <div class="cta">
    {#if wallet.connected}
      <a class="btn btn-primary" href="/dashboard">Go to dashboard</a>
    {:else}
      <a class="btn btn-primary" href="/onboarding">Start with Passkey</a>
    {/if}
    <a class="btn btn-secondary" href="/invoices/create">Create invoice</a>
  </div>
</section>

<section class="grid">
  <div class="card">
    <h3>Passkey wallet</h3>
    <p>OpenZeppelin Smart Account Kit. Biometric login, gasless via Channels relayer.</p>
  </div>
  <div class="card">
    <h3>Yield escrow</h3>
    <p>Invoice principal sits in DeFindex/Blend until the client releases payment.</p>
  </div>
  <div class="card">
    <h3>CCTP deposits</h3>
    <p>Pay from EVM USDC. Circle CctpForwarder routes into AmanaCore on Stellar.</p>
  </div>
</section>

<style>
  .hero {
    max-width: 640px;
    margin-bottom: 48px;
  }
  .eyebrow {
    font-size: 13px;
    font-weight: 500;
    color: var(--primary-600);
    margin: 0 0 12px;
  }
  h1 {
    font-size: 36px;
    line-height: 1.15;
    letter-spacing: -0.03em;
    margin: 0 0 16px;
  }
  .lead {
    font-size: 18px;
    color: var(--neutral-700);
    margin: 0 0 28px;
  }
  .cta {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 16px;
  }
  .card h3 {
    margin: 0 0 8px;
    font-size: 16px;
  }
  .card p {
    margin: 0;
    font-size: 14px;
    color: var(--neutral-700);
  }
</style>
