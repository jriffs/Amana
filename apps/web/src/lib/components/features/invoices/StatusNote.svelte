<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { IconComponent } from '$lib/types';

  /** Inline message box. Tone uses token pairs only: info, neutral, warning, error. */
  type Props = { tone?: 'info' | 'neutral' | 'warning' | 'error'; icon?: IconComponent; title?: string; children?: Snippet };
  let { tone = 'info', icon, title, children }: Props = $props();
  const Icon = $derived(icon);
</script>

<div class="note {tone}">
  {#if Icon}<Icon size={20} strokeWidth={2} aria-hidden="true" />{/if}
  <div>{#if title}<b>{title}</b>{/if}{@render children?.()}</div>
</div>

<style>
  .note { display: flex; gap: 10px; align-items: flex-start; padding: 14px; border-radius: var(--radius-btn); font-size: 14px; line-height: 1.45; }
  .note :global(svg) { flex: none; margin-top: 1px; } b { display: block; font-weight: 600; }
  .info { background: var(--color-info-50); color: var(--color-info-700); }
  .neutral { background: var(--color-neutral-100); color: var(--color-neutral-700); }
  .warning { background: var(--color-warning-50); color: var(--color-warning-700); }
  .error { background: var(--color-error-50); color: var(--color-error-700); }
</style>
