<script lang="ts">
  import { Button, MoneyText, NetworkSelector } from "$lib/components/ui";
  import Lock from "@lucide/svelte/icons/lock";
  import CircleCheck from "@lucide/svelte/icons/circle-check";
  import { formatMoney, truncateAddress } from "$lib/utils/format";
  import Notice from "./Notice.svelte";
  import { NETWORK_LABELS, type PayMock } from "./pay.service";
  import type { PayStore } from "./pay.svelte";

  let {
    store,
    mock,
    onpay,
    onsimulate,   // ← add
  }: {
    store: PayStore;
    mock: PayMock;
    onpay: () => void;
    onsimulate?: () => void;  // ← add
  } = $props();
  const networkName = $derived(NETWORK_LABELS[store.network] ?? store.network);
  let selector: HTMLDivElement | undefined = $state();
  const busy = $derived(store.payment !== "idle");
</script>

<div class="panel">
  <div bind:this={selector} class="net">
    <span class="text-label">Pay from</span>
    <NetworkSelector
      bind:value={store.network}
      label="Pay from"
      disabled={busy || store.wallet === "connecting"}
    />
  </div>

  {#if store.wallet !== "connected"}
    <Button
      size="lg"
      fullWidth
      loading={store.wallet === "connecting"}
      onclick={() => store.connect(mock)}
    >
      {store.wallet === "connecting" ? "Connecting…" : "Connect wallet"}
    </Button>
    {#if store.wallet === "connecting"}
      <p class="hint" role="status">Approve the connection in your wallet.</p>
    {:else}
      <p class="assure">
        <Lock size={16} aria-hidden="true" />Your money is held safely until you
        release it.
      </p>
    {/if}
  {:else}
    <div class="wallet">
      <span class="who">
        <CircleCheck size={20} aria-hidden="true" />Wallet connected ·
        <span class="tabular">
          {truncateAddress(store.address ?? "", 6, 4)}
        </span>
      </span>
      {#if store.balance !== null && !store.reading}<span class="bal">
          <MoneyText value={store.balance} size="sm" tone="muted" /> available
        </span>{/if}
    </div>

    {#if store.needsSwitch}
      <Notice tone="warning">
        Your wallet is on a different network. Switch to {networkName} to continue.
      </Notice>
      <Button
        size="lg"
        fullWidth
        loading={store.switching}
        onclick={() => store.switchNetwork(mock)}
      >
        Switch to {networkName}
      </Button>
    {:else if store.insufficient}
      <Notice tone="error">
        Your wallet has {formatMoney(store.balance ?? 0)} USDC on {networkName}.
        You need {formatMoney(store.invoice?.amount ?? 0)} USDC to pay this invoice.
      </Notice>
      <Button size="lg" fullWidth disabled>Pay with USDC</Button>
      <Button
        variant="ghost"
        fullWidth
        onclick={() =>
          selector?.querySelector<HTMLInputElement>("input")?.focus()}
      >
        Choose another network
      </Button>
    {:else}
      <Button
        size="lg"
        fullWidth
        loading={store.payment === "signing" || store.reading}
        disabled={!store.canPay && store.payment === "idle"}
        onclick={onpay}
      >
        Pay with USDC
      </Button>
      {#if !busy}
        <Button
          variant="ghost"
          fullWidth
          onclick={() => onsimulate?.()}
        >
          Simulate payment (demo)
        </Button>
      {/if}
      {#if store.payment === "signing"}<p class="hint" role="status">
          Approve the payment in your wallet.
        </p>
      {:else}<p class="assure">
          <Lock size={16} aria-hidden="true" />Your money is held safely until
          you release it.
        </p>{/if}
    {/if}
  {/if}
</div>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .net {
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: flex-start;
  }
  .wallet {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding: var(--space-3) 14px;
    background: var(--bg-subtle);
    border-radius: var(--radius-btn);
    font-size: 14px;
  }
  .who {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .who :global(svg) {
    color: var(--color-success-600);
  }
  .bal {
    color: var(--text-secondary);
    display: inline-flex;
    gap: 4px;
    align-items: baseline;
  }
  .assure,
  .hint {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    font-size: 13px;
    color: var(--text-secondary);
    text-align: center;
  }
  .assure :global(svg) {
    color: var(--color-primary-600);
  }
</style>
