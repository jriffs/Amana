<script lang="ts">
  import type { NetworkId } from '$lib/types';
  type Option = { id: NetworkId | string; label: string };
  type Props = { value?: string; options?: Option[]; disabled?: boolean; label?: string };
  let { value = $bindable('base'), options = [{ id: 'base', label: 'Base' }, { id: 'arbitrum', label: 'Arbitrum' }, { id: 'ethereum', label: 'Ethereum' }],
    disabled = false, label = 'Network' }: Props = $props();
  const name = $props.id();
</script>

<!-- Native radio group: arrow keys, focus and screen-reader semantics come for free. -->
<div class="seg" role="radiogroup" aria-label={label} class:disabled>
  {#each options as o}
    <label class="opt">
      <input type="radio" {name} value={o.id} bind:group={value} {disabled} />
      <span>{o.label}</span>
    </label>
  {/each}
</div>

<style>
  .seg { display: inline-flex; gap: 4px; padding: 4px; background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-btn); max-width: 100%; overflow-x: auto; }
  .opt { position: relative; display: block; cursor: pointer; }
  .opt::after { content: ''; position: absolute; inset: -4px 0; } /* 44px touch area */
  input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: inherit; }
  span { display: flex; align-items: center; height: 36px; padding: 0 16px; border-radius: 9px; font-size: 14px; font-weight: 500; color: var(--text-secondary); white-space: nowrap; transition: background-color var(--duration-fast) var(--ease); }
  input:checked + span { background: var(--bg-selected); color: var(--color-primary-700); font-weight: 600; }
  input:focus-visible + span { outline: 2px solid var(--focus-ring); outline-offset: 0; }
  .disabled { cursor: not-allowed; } .disabled span { color: var(--color-neutral-300); }
</style>
