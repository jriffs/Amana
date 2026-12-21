<script lang="ts">
  import type { Snippet } from 'svelte';
  /** Shared landing section: heading, optional intro, content. Background alternates page / surface. */
  let { id, title, tone = 'page', children }: { id?: string; title: string; tone?: 'page' | 'surface'; children: Snippet } = $props();
</script>

<section {id} class={tone} aria-labelledby={id ? `${id}-title` : undefined}>
  <div class="wrap">
    <h2 id={id ? `${id}-title` : undefined} class="text-h1">{title}</h2>
    {@render children()}
  </div>
</section>

<style>
  section { padding-block: 40px; scroll-margin-top: 16px; }
  .page { background: var(--bg-page); } .surface { background: var(--bg-surface); }
  .wrap { display: flex; flex-direction: column; gap: var(--space-6); max-width: var(--content-max); margin-inline: auto; padding-inline: var(--space-4); }
  h2 { max-width: 680px; }
  @media (min-width: 640px) { .wrap { padding-inline: var(--space-6); } }
  @media (min-width: 1024px) { section { padding-block: 64px; } .wrap { padding-inline: var(--space-8, 32px); gap: var(--space-8, 32px); } }
</style>
