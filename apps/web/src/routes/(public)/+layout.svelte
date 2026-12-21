<script lang="ts">
  import { Logo } from '$lib/components/ui';
  import Lock from '@lucide/svelte/icons/lock';
  let { children } = $props();
</script>

<header class="bar">
  <Logo height={28} />
  <span class="secure"><Lock size={16} aria-hidden="true" />Secure payment</span>
</header>
<main class="pay-column">{@render children()}</main>

<style>
  .bar { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); min-height: 64px; padding: 0 var(--space-4); background: var(--bg-surface); border-bottom: 1px solid var(--border-subtle); }
  .secure { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 500; color: var(--text-secondary); }
  .secure :global(svg) { color: var(--color-primary-600); }
  main { display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-6) var(--space-4) calc(var(--space-6) + env(safe-area-inset-bottom, 0px)); }
  @media (min-width: 640px) { .bar { padding: 0 var(--space-6); } }
  @media (min-width: 1024px) { .bar { padding: 0 var(--space-8, 32px); } }
</style>
