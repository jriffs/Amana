<script lang="ts">
  import { Skeleton } from '$lib/components/ui';
</script>

<div class="stack" role="status" aria-label="Loading savings">
  <Skeleton variant="block" height={168} />
  <Skeleton variant="text" width="70%" />
  <div class="grid">
    <div class="card"><Skeleton variant="text" width="40%" /><Skeleton variant="block" height={44} /><Skeleton variant="block" height={44} /></div>
    <div class="card"><Skeleton variant="row" /><Skeleton variant="row" /><Skeleton variant="row" /></div>
  </div>
</div>

<style>
  .stack { display: flex; flex-direction: column; gap: var(--space-4); }
  .grid { display: grid; gap: var(--space-4); }
  .card { display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-5); background: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: var(--radius-card); }
  @media (min-width: 640px) { .grid { grid-template-columns: 1fr 1fr; } }
  @media (min-width: 1024px) { .grid { grid-template-columns: 380px 1fr; gap: var(--space-6); } }
</style>
