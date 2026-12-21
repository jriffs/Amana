<script lang="ts">
  import { Button, Card, MoneyText, Skeleton } from '$lib/components/ui';
  import { routes } from '$lib/config/navigation';

  let { lifetimeYield, loading = false }: { lifetimeYield: number; loading?: boolean } = $props();
</script>

<Card padding="md" as="section" aria-labelledby="snapshot-title" aria-busy={loading || undefined}>
  <div class="snap">
    <h2 id="snapshot-title" class="text-h3">Savings snapshot</h2>
    {#if loading}
      <Skeleton variant="stat" /><Skeleton variant="text" lines={2} /><Skeleton variant="block" height={44} />
    {:else}
      <div class="stat">
        <span class="label">Lifetime yield</span>
        <MoneyText value={lifetimeYield} size="lg" tone="yield" showSign />
      </div>
      <p class="earning">Your money is earning while you work.</p>
      <Button variant="secondary" fullWidth href={routes.savings}>Withdraw</Button>
    {/if}
  </div>
</Card>

<style>
  .snap { display: flex; flex-direction: column; gap: 12px; }
  .stat { display: flex; flex-direction: column; gap: 4px; }
  .label { font-size: 13px; font-weight: 500; color: var(--text-tertiary); }
  .earning { margin: 0; font-size: 14px; color: var(--text-secondary); }
</style>
