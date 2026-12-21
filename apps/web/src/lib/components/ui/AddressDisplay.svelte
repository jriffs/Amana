<script lang="ts">
  import CopyButton from './CopyButton.svelte';
  import { truncateAddress } from '$lib/utils/format';
  /** Works for C… (contract), W… (muxed) and 0x… (EVM) addresses. Hover/long-press title shows the full value. */
  let { address, head = 6, tail = 4 }: { address: string; head?: number; tail?: number } = $props();
</script>

<span class="addr"><code title={address}>{truncateAddress(address, head, tail)}</code><CopyButton value={address} iconOnly variant="ghost" ariaLabel="Copy address" /></span>

<style>
  .addr { display: inline-flex; align-items: center; gap: 4px; padding: 2px 2px 2px 12px; background: var(--bg-subtle); border-radius: var(--radius-input); }
  code { font: 13px ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--text-secondary); }
</style>
