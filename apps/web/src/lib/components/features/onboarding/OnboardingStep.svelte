<script lang="ts">
  import { onMount } from 'svelte';
  import type { Snippet } from 'svelte';
  import Logo from '$lib/components/ui/Logo.svelte';

  type Props = {
    title: string;
    description?: string;
    /** Move focus to the heading when this step appears (all steps except the first screen). */
    focusHeading?: boolean;
    /** Success moment: the text fades in 150 ms after the check (300 ms). */
    staggerText?: boolean;
    art?: Snippet;
    children?: Snippet;
    actions?: Snippet;
  };
  let { title, description, focusHeading = true, staggerText = false, art, children, actions }: Props = $props();
  let heading: HTMLHeadingElement | undefined = $state();
  onMount(() => { if (focusHeading) heading?.focus({ preventScroll: true }); });
</script>

<div class="panel">
  <div class="col">
    <Logo variant="full" height={32} />
    {#if art}<div class="art">{@render art()}</div>{/if}
    <div class={["text", staggerText && "stagger"]}>
      <h1 class="text-h1" tabindex="-1" bind:this={heading}>{title}</h1>
      {#if description}<p class="desc">{description}</p>{/if}
    </div>
    {@render children?.()}
    {#if actions}<div class="actions">{@render actions()}</div>{/if}
  </div>
</div>

<style>
  .panel { width: 100%; max-width: 400px; }
  .col { display: flex; flex-direction: column; align-items: center; gap: 20px; text-align: center; }
  .art { margin-top: 8px; display: grid; place-items: center; }
  h1 { outline: none; margin: 0; }
  .desc { margin: 8px 0 0; font-size: 16px; line-height: 1.5; color: var(--text-secondary); }
  .actions { display: flex; flex-direction: column; gap: 12px; width: 100%; }
  .stagger { animation: rise-in 150ms var(--ease) 300ms both; }
  @keyframes rise-in { from { opacity: 0; } to { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .stagger { animation: none; } }
  /* Tablet and desktop: the steps sit on a card (Section 4 layout) */
  @media (min-width: 640px) {
    .panel { max-width: 480px; box-sizing: border-box; padding: 40px 48px; background: var(--bg-surface); border: 1px solid var(--border-subtle);
      border-radius: var(--radius-modal); box-shadow: var(--shadow-raised); }
    .col { max-width: 400px; margin-inline: auto; }
  }
  @media (min-width: 1024px) { h1 { font-size: 36px; } }
</style>
