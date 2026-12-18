<script lang="ts">
  import { page } from '$app/stores';
  import {
    simGetInvoice,
    simFundInvoice,
    formatUsdc,
    type InvoiceView
  } from '$lib/amanaClient';
  import { config } from '$lib/config';
  import {
    PAY_CHAINS,
    toEvmAmount,
    format6,
    STELLAR_CCTP_FORWARDER,
    type PayChain
  } from '$lib/cctp/config';
  import { buildForwarderHookData } from '$lib/cctp/hookData';

  const muxedId = $derived(Number($page.params.muxedId));
  let inv = $state<(InvoiceView & { claimSecret?: string }) | null>(null);
  let chain = $state<PayChain>('base');
  let status = $state<'idle' | 'connecting' | 'funded' | 'error'>('idle');
  let message = $state<string | null>(null);
  let walletAddress = $state<string | null>(null);

  $effect(() => {
    inv = simGetInvoice(muxedId);
  });

  const selected = $derived(PAY_CHAINS.find((c) => c.id === chain)!);
  const amountEvm = $derived(inv ? toEvmAmount(inv.amount) : 0n);

  async function connectWallet() {
    status = 'connecting';
    message = null;
    try {
      const eth = (window as unknown as { ethereum?: { request: (a: unknown) => Promise<unknown> } })
        .ethereum;
      if (!eth) throw new Error('No EVM wallet found. Install MetaMask or Coinbase Wallet.');
      const accounts = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
      walletAddress = accounts[0] ?? null;
      try {
        await eth.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: `0x${selected.chainId.toString(16)}` }]
        });
      } catch {
        message = `Please switch your wallet to ${selected.label} (chain ${selected.chainId}).`;
      }
      status = 'idle';
    } catch (e) {
      status = 'error';
      message = e instanceof Error ? e.message : 'Connect failed';
    }
  }

  function payWithCctp() {
    message =
      'Live CCTP: use packages/cctp-helpers to encode depositForBurnWithHook. For the demo, use Simulate payment.';
  }

  function simulatePay() {
    if (!inv) return;
    try {
      if (inv.status !== 'Created') {
        message = `Invoice is already ${inv.status}`;
        return;
      }
      simFundInvoice(inv.id);
      inv = simGetInvoice(muxedId);
      status = 'funded';
      message =
        'Simulated: payment received. Invoice is Funded. Production path: CCTP burn → attestation → CctpForwarder → on_deposit.';
    } catch (e) {
      status = 'error';
      message = e instanceof Error ? e.message : 'Simulate failed';
    }
  }
</script>

<section class="checkout">
  {#if !inv}
    <div class="card">
      <h1>Invoice not found</h1>
      <p>Check the payment link or ask the freelancer for a new one.</p>
    </div>
  {:else if inv.status === 'Funded' || inv.status === 'Released' || status === 'funded'}
    <div class="card success">
      <h1>Payment received</h1>
      <p>
        Invoice <strong>#{inv.id}</strong> is
        <span class="badge badge-funded">Funded</span>
      </p>
      <p class="amount money">${formatUsdc(inv.amount)} USDC</p>
      <p class="note">
        Funds are in yield-bearing escrow on Stellar. The freelancer is paid when you release with
        the claim secret.
      </p>
    </div>
  {:else}
    <div class="card">
      <p class="eyebrow">Pay invoice</p>
      <h1>#{inv.id} · {inv.description || 'Freelance work'}</h1>
      <p class="amount money">${formatUsdc(inv.amount)} USDC</p>
      <p class="sub">
        Pay from Base or Arbitrum. USDC bridges via Circle CCTP into productive escrow on Stellar.
      </p>

      <div class="field">
        <label>Source chain</label>
        <div class="chains">
          {#each PAY_CHAINS as c}
            <button
              type="button"
              class="chip"
              class:active={chain === c.id}
              onclick={() => (chain = c.id)}
            >
              {c.label}
            </button>
          {/each}
        </div>
      </div>

      <div class="meta">
        <div><span>You pay</span><strong class="money">{format6(amountEvm)} USDC</strong></div>
        <div><span>Destination</span><strong>Stellar (CCTP domain 27)</strong></div>
        <div>
          <span>Forwarder</span>
          <code class="mono">{STELLAR_CCTP_FORWARDER.slice(0, 8)}…</code>
        </div>
      </div>

      {#if !walletAddress}
        <button class="btn btn-primary" onclick={connectWallet} disabled={status === 'connecting'}>
          {status === 'connecting' ? 'Connecting…' : 'Connect wallet'}
        </button>
      {:else}
        <p class="wallet mono">{walletAddress.slice(0, 6)}…{walletAddress.slice(-4)}</p>
        <div class="actions">
          <button class="btn btn-primary" type="button" onclick={payWithCctp}>Pay with CCTP</button>
          <button class="btn btn-secondary" type="button" onclick={simulatePay}
            >Simulate payment (demo)</button
          >
        </div>
      {/if}

      {#if message}
        <p class="info">{message}</p>
      {/if}

      <details class="tech">
        <summary>Technical path</summary>
        <ol>
          <li>Approve USDC → TokenMessengerV2 on {selected.label}</li>
          <li>
            depositForBurnWithHook — domain 27, mintRecipient = CctpForwarder, hookData = AmanaCore
            strkey
          </li>
          <li>Circle attestation → CctpForwarder.mint_and_forward on Stellar</li>
          <li>AmanaCore on_deposit({muxedId}, amount) → invoice Funded</li>
        </ol>
      </details>
    </div>
  {/if}
</section>

<style>
  .checkout {
    max-width: 480px;
    margin: 0 auto;
  }
  .eyebrow {
    font-size: 13px;
    font-weight: 500;
    color: var(--neutral-500);
    margin: 0 0 4px;
  }
  h1 {
    margin: 0 0 8px;
    font-size: 24px;
  }
  .amount {
    font-size: 36px;
    letter-spacing: -0.02em;
    margin: 0 0 8px;
  }
  .sub {
    color: var(--neutral-700);
    margin: 0 0 24px;
    font-size: 15px;
  }
  .chains {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .chip {
    height: 36px;
    padding: 0 14px;
    border-radius: 9999px;
    border: 1px solid var(--neutral-300);
    background: var(--white);
    font-size: 14px;
    font-weight: 500;
  }
  .chip.active {
    border-color: var(--primary-500);
    background: var(--primary-50);
    color: var(--primary-900);
  }
  .meta {
    display: grid;
    gap: 8px;
    margin: 20px 0 24px;
    padding: 16px;
    background: var(--neutral-50);
    border-radius: 12px;
    font-size: 14px;
  }
  .meta div {
    display: flex;
    justify-content: space-between;
  }
  .meta span {
    color: var(--neutral-500);
  }
  .mono {
    font-family: ui-monospace, monospace;
    font-size: 12px;
  }
  .wallet {
    margin-bottom: 12px;
    color: var(--neutral-500);
  }
  .actions {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .info {
    margin-top: 16px;
    font-size: 14px;
    color: var(--neutral-700);
  }
  .success .note {
    color: var(--neutral-700);
    margin-top: 12px;
  }
  .tech {
    margin-top: 28px;
    font-size: 13px;
    color: var(--neutral-700);
  }
  .tech summary {
    cursor: pointer;
    font-weight: 500;
    color: var(--primary-600);
  }
  .tech ol {
    padding-left: 20px;
    margin: 12px 0;
  }
</style>
