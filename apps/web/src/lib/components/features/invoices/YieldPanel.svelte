<script lang="ts">
  import { YieldTick } from '$lib/components/features/dashboard';
  /** Funded only. A new value cross-fades in (Yield tick); feed it at most every 5 s and not while the tab is hidden. */
  let { accrued }: { accrued: number } = $props();
</script>

<section class="panel" aria-label="Yield accrued">
  <span class="label">Yield accrued</span>
  <YieldTick value={accrued} />
  <p>Your client’s payment is earning while the work is in progress.</p>
</section>

<style>
  .panel { display: flex; flex-direction: column; gap: 4px; padding: 20px; background: var(--color-money-bg); border-radius: var(--radius-card); }
  .label { font-size: 13px; font-weight: 500; color: var(--color-yield-700); } p { margin: 4px 0 0; font-size: 14px; color: var(--text-secondary); }
</style>
