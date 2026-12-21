<script lang="ts">
  import { Card } from '$lib/components/ui';
  import Section from './Section.svelte';
  import { problems } from './content';
</script>

<Section title="A better way to get paid">
  <ul>
    {#each problems as p}
      <li>
        <Card padding="md">
          <span class="text-label">The problem</span>
          <h3 class="text-h3">{p.problem}</h3>
          <p class="small">{p.detail}</p>
          <span class="text-label with">With Amana</span>
          <p class="fix">{p.solution}</p>
        </Card>
      </li>
    {/each}
  </ul>
</Section>

<style>
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-4); }
  li > :global(*) { height: 100%; }
  h3 { margin: var(--space-1) 0 var(--space-2); }
  .small { font-size: 14px; color: var(--text-secondary); }
  .with { display: block; margin-top: var(--space-4); color: var(--color-primary-700); }
  .fix { font-weight: 500; margin-top: var(--space-1); }
  @media (min-width: 640px) { ul { grid-template-columns: repeat(3, 1fr); gap: var(--space-6); } }
</style>
