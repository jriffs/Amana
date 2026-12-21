<script lang="ts">
  import type { Snippet } from 'svelte';
  import CircleAlert from '@lucide/svelte/icons/circle-alert';

  /** Inline message. warning/error/info text uses the -700 shades (D1). Requested as a shared component in COMPONENT-REQUESTS.md. */
  let { tone = 'info', children }: { tone?: 'warning' | 'error' | 'info'; children?: Snippet } = $props();
</script>

<p class="notice {tone}" role={tone === 'error' ? 'alert' : 'status'}><CircleAlert size={20} aria-hidden="true" /><span>{@render children?.()}</span></p>

<style>
  .notice { display: flex; align-items: flex-start; gap: 10px; padding: var(--space-3) 14px; font-size: 14px; border-radius: var(--radius-btn); }
  .notice :global(svg) { flex: none; }
  .warning { background: var(--color-warning-50); color: var(--color-warning-700); }
  .error { background: var(--color-error-50); color: var(--color-error-700); }
  .info { background: var(--color-info-50); color: var(--color-info-700); }
</style>
