<script lang="ts">
  import { wallet } from '$lib/wallet.svelte';
  import { simGetSavings, formatUsdc } from '$lib/amanaClient';

  let principal = $state(0n);
  let shares = $state(0n);

  $effect(() => {
    if (wallet.address) {
      const s = simGetSavings(wallet.address);
      principal = s?.principal ?? 0n;
      shares = s?.shares ?? 0n;
    } else {
      principal = 0n;
      shares = 0n;
    }
  });
</script>

<h1>Savings</h1>
<p class="lead">
  Portion of each released invoice (your save %) stays in yield-bearing savings.
</p>

{#if !wallet.connected}
  <div class="card">
    <p><a href="/onboarding">Connect</a> to view savings.</p>
  </div>
{:else}
  <div class="stats">
    <div class="card">
      <span>Principal</span>
      <strong class="money yield">${formatUsdc(principal)}</strong>
    </div>
    <div class="card">
      <span>Shares (sim)</span>
      <strong class="money">{formatUsdc(shares)}</strong>
    </div>
  </div>
  <p class="note">
    Live balances will read from AmanaCore + YieldAdapter once the contract is deployed.
  </p>
{/if}

<style>
  h1 {
    margin: 0 0 8px;
    font-size: 28px;
  }
  .lead {
    color: var(--neutral-700);
    margin: 0 0 24px;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 12px;
  }
  .card span {
    display: block;
    font-size: 13px;
    color: var(--neutral-500);
    margin-bottom: 6px;
  }
  .card strong {
    font-size: 28px;
  }
  .note {
    margin-top: 20px;
    font-size: 13px;
    color: var(--neutral-500);
  }
</style>
