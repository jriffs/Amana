<script lang="ts">
  import Section from './Section.svelte';
  import { steps } from './content';
</script>

<Section id="how-it-works" title="How it works" tone="surface">
  <ol>
    {#each steps as s, i}
      <li><span class="n" aria-hidden="true">{i + 1}</span><div><h3>{s?.title}</h3><p>{s?.text}</p></div></li>
    {/each}
  </ol>
</Section>

<style>
  ol { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-5); }
  li { display: flex; gap: var(--space-3); align-items: flex-start; }
  .n { display: grid; place-items: center; flex: none; width: 32px; height: 32px; border-radius: var(--radius-full); background: var(--color-primary-50); color: var(--color-primary-700); font-weight: 600; }
  h3 { margin: 0; font-size: 16px; font-weight: 600; }
  p { margin: var(--space-1) 0 0; font-size: 14px; color: var(--text-secondary); }
  @media (min-width: 640px) { ol { grid-template-columns: 1fr 1fr; } }
  @media (min-width: 1024px) { ol { grid-template-columns: repeat(4, 1fr); gap: var(--space-6); } }
</style>
