<script lang="ts">
  import { formatMoney } from '$lib/utils/format';

  type Props = {
    /** Invoice amount in USDC, used only for the live preview. */
    amount?: number;
    /** 0–100, percent that goes to savings. Default 20. */
    value?: number;
    chips?: number[];
    disabled?: boolean;
  };
  let { amount = 0, value = $bindable(20), chips = [0, 10, 20, 30, 50], disabled = false }: Props = $props();

  const id = $props.id();
  const total = $derived(Number.isFinite(amount) && amount > 0 ? amount : 0);
  // Compute savings in cents and derive liquid from it so the two always sum exactly.
  const savings = $derived(Math.round(total * value) / 100);
  const liquid = $derived(Math.round((total - savings) * 100) / 100);
</script>

<div class="src">
  <div class="top">
    <label for="{id}-range" class="label">Auto-save split</label>
    <span class="pct tabular">{value}%</span>
  </div>
  <input id="{id}-range" type="range" min="0" max="100" step="1" bind:value {disabled}
    style:--fill="{value}%" aria-valuetext="{value} percent goes to savings" />
  <div class="chips" role="group" aria-label="Quick split">
    {#each chips as c}
      <button type="button" class="chip" class:on={value === c} aria-pressed={value === c} {disabled} onclick={() => (value = c)}>{c}%</button>
    {/each}
  </div>
  <p class="preview">You receive <b class="tabular">${formatMoney(liquid)}</b> liquid · <b class="tabular">${formatMoney(savings)}</b> goes to savings</p>
</div>

<style>
  .src { display: flex; flex-direction: column; gap: 8px; width: 100%; }
  .top { display: flex; justify-content: space-between; align-items: baseline; }
  .label { font-size: 13px; font-weight: 500; color: var(--text-secondary); }
  .pct { font-size: 14px; font-weight: 600; }
  input[type='range'] { -webkit-appearance: none; appearance: none; width: 100%; height: 44px; margin: 0; background: transparent; cursor: pointer; }
  input[type='range']:disabled { cursor: not-allowed; opacity: 0.6; }
  input[type='range']::-webkit-slider-runnable-track { height: 8px; border-radius: var(--radius-full); background: linear-gradient(to right, var(--color-primary-600) var(--fill), var(--color-neutral-100) var(--fill)); }
  input[type='range']::-moz-range-track { height: 8px; border-radius: var(--radius-full); background: var(--color-neutral-100); }
  input[type='range']::-moz-range-progress { height: 8px; border-radius: var(--radius-full); background: var(--color-primary-600); }
  input[type='range']::-webkit-slider-thumb { -webkit-appearance: none; width: 24px; height: 24px; margin-top: -8px; border-radius: 50%; background: #fff; border: 2px solid var(--color-primary-600); box-shadow: var(--shadow-card); }
  input[type='range']::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%; background: #fff; border: 2px solid var(--color-primary-600); box-shadow: var(--shadow-card); }
  input[type='range']:focus-visible { outline: none; }
  input[type='range']:focus-visible::-webkit-slider-thumb { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
  input[type='range']:focus-visible::-moz-range-thumb { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip { position: relative; height: 36px; padding: 0 14px; background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-full); font-size: 14px; font-weight: 500; cursor: pointer; transition: background-color var(--duration-fast) var(--ease); }
  .chip::after { content: ''; position: absolute; inset: -4px 0; } /* 44px touch area */
  .chip.on { background: var(--bg-selected); border-color: var(--color-primary-600); color: var(--color-primary-700); }
  .preview { margin-top: 4px; padding: 12px 14px; background: var(--color-money-bg); border-radius: 12px; font-size: 14px; }
  .preview b { font-weight: 600; }
</style>
