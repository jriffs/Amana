<script lang="ts">
  import { MoneyText, YieldBadge } from '$lib/components/ui';
  import type { SavingsSummary } from './savings.service';

  let { summary, total }: { summary: SavingsSummary; total: number } = $props();
</script>

<section class="hero" aria-labelledby="total-label">
  <p class="label" id="total-label">Total savings</p>
  <MoneyText value={total} size="xl" />
  <div class="line">
    <span class="small">Principal <MoneyText value={summary.principal} size="sm" /></span>
    <YieldBadge amount={summary.yield} />
  </div>
  <p class="lifetime small">Lifetime earnings <MoneyText value={summary.lifetimeYield} size="sm" tone="yield" showSign /></p>
</section>

<style>
  .hero { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-2); padding: var(--space-5); background: var(--color-money-bg); border-radius: var(--radius-card); }
  .label { font-size: 13px; font-weight: 500; color: var(--text-secondary); }
  .line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2) var(--space-3); }
  .small { font-size: 14px; color: var(--text-secondary); }
  .lifetime { width: 100%; padding-top: var(--space-2); border-top: 1px solid var(--border-subtle); }
</style>
