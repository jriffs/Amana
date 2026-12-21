<script lang="ts">
  import type { Snippet } from 'svelte';
  type Props = {
    padding?: 'sm' | 'md' | 'lg';      // 16 / 20 / 24
    /** Raised shadow on hover. Auto-true when href or onclick is set. */
    interactive?: boolean;
    href?: string;                      // renders <a>
    onclick?: (e: MouseEvent) => void;  // renders <button>
    as?: 'div' | 'section' | 'article' | 'li';
    class?: string;
    children?: Snippet;
    [key: string]: unknown;
  };
  let { padding = 'md', interactive = false, href, onclick, as = 'div', class: klass = '', children, ...rest }: Props = $props();
  const tag = $derived(href ? 'a' : onclick ? 'button' : as);
</script>

<svelte:element this={tag} {href} {onclick} type={tag === 'button' ? 'button' : undefined}
  class="card p-{padding} {klass}" class:interactive={interactive || !!href || !!onclick} {...rest}>
  {@render children?.()}
</svelte:element>

<style>
  .card { display: block; width: 100%; text-align: left; font: inherit; color: inherit; text-decoration: none; background: var(--bg-surface);
    border: 1px solid var(--border-subtle); border-radius: var(--radius-card); box-shadow: var(--shadow-card); }
  .p-sm { padding: 16px; } .p-md { padding: 20px; } .p-lg { padding: 24px; }
  .interactive { cursor: pointer; transition: box-shadow var(--duration-fast) var(--ease); }
  .interactive:hover { box-shadow: var(--shadow-raised); }
</style>
