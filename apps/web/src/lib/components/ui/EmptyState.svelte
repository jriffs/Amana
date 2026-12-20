<script lang="ts">
  import type { Snippet } from 'svelte';
  import Illustration from './Illustration.svelte';
  import type { IllustrationName } from '$lib/types';
  type Props = { title: string; description?: string; illustration?: IllustrationName; headingLevel?: 'h2' | 'h3'; /** ONE primary action (a <Button>) */ action?: Snippet };
  let { title, description, illustration, headingLevel = 'h2', action }: Props = $props();
</script>

<div class="es">
  {#if illustration}<Illustration name={illustration} />{/if}
  <svelte:element this={headingLevel} class="title">{title}</svelte:element>
  {#if description}<p class="desc">{description}</p>{/if}
  {#if action}<div class="action">{@render action()}</div>{/if}
</div>

<style>
  .es { display: flex; flex-direction: column; align-items: center; gap: 8px; max-width: 320px; margin-inline: auto; padding: 24px 16px; text-align: center; }
  .title { font-size: 20px; line-height: 1.3; font-weight: 600; }
  .desc { font-size: 14px; line-height: 1.45; color: var(--text-secondary); }
  .action { margin-top: 8px; }
</style>
