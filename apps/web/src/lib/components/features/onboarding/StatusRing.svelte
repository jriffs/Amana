<script lang="ts">
  import type { Snippet } from 'svelte';
  /** 96 px round icon holder. Tones use only token pairs: primary-50/600, info-50/700, warning-50/700. */
  let { tone = 'primary', children }: { tone?: 'primary' | 'info' | 'warning'; children?: Snippet } = $props();
</script>

<div class="ring {tone}" aria-hidden="true">{@render children?.()}</div>

<style>
  .ring { width: 96px; height: 96px; border-radius: var(--radius-full); display: grid; place-items: center; }
  .primary { background: var(--color-primary-50); color: var(--color-primary-600); }
  .info { background: var(--color-info-50); color: var(--color-info-700); }
  .warning { background: var(--color-warning-50); color: var(--color-warning-700); }
</style>
