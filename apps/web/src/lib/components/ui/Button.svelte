<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import type { IconComponent } from '$lib/types';

  type Props = Omit<HTMLButtonAttributes, 'children' | 'class'> & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
    size?: 'sm' | 'md' | 'lg';
    loading?: boolean;
    fullWidth?: boolean;
    /** Square button with only an icon. You MUST pass aria-label. */
    iconOnly?: boolean;
    /** Renders an <a> instead of a <button>. */
    href?: string;
    iconLeft?: IconComponent;
    iconRight?: IconComponent;
    class?: string;
    children?: Snippet;
  };

  let {
    variant = 'primary', size = 'md', loading = false, fullWidth = false, iconOnly = false,
    href, iconLeft, iconRight, disabled = false, type = 'button', onclick,
    class: klass = '', children, ...rest
  }: Props = $props();

  const iconSize = $derived(size === 'sm' ? 16 : 20);
  function handleClick(e: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
    if (loading) { e.preventDefault(); return; }
    (onclick as ((e: MouseEvent) => void) | undefined)?.(e);
  }
</script>

{#snippet content()}
  {#if loading}
    <span class="spinner" aria-hidden="true"></span>
  {:else if iconLeft}
    {@const Left = iconLeft}
    <Left size={iconSize} aria-hidden="true" />
  {/if}
  {@render children?.()}
  {#if iconRight && !loading}
    {@const Right = iconRight}
    <Right size={iconSize} aria-hidden="true" />
  {/if}
{/snippet}

{#if href && !disabled}
  <a {href} class="btn {variant} {size} {klass}" class:full={fullWidth} class:icon-only={iconOnly} {...(rest as Record<string, unknown>)}>
    {@render content()}
  </a>
{:else}
  <button
    {type} {disabled}
    class="btn {variant} {size} {klass}" class:full={fullWidth} class:icon-only={iconOnly}
    aria-busy={loading || undefined}
    onclick={handleClick}
    {...rest}
  >
    {@render content()}
  </button>
{/if}

<style>
  .btn {
    --h: 44px;
    position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
    height: var(--h); padding: 0 20px; font: 600 16px/1 var(--font-sans);
    border: 1px solid transparent; border-radius: var(--radius-btn);
    cursor: pointer; text-decoration: none; white-space: nowrap; user-select: none;
    transition: background-color var(--duration-fast) var(--ease), opacity var(--duration-fast) var(--ease),
      border-color var(--duration-fast) var(--ease), transform var(--duration-fast) var(--ease);
  }
  .sm { --h: 36px; padding: 0 14px; font-size: 14px; }
  .sm::after { content: ''; position: absolute; inset: -4px 0; } /* 44px touch area */
  .lg { --h: 52px; padding: 0 28px; }
  .full { width: 100%; }
  .icon-only { width: var(--h); padding: 0; }
  .btn:active:not(:disabled) { opacity: 0.85; transform: scale(0.99); }

  .primary { background: var(--action); color: #fff; }
  .primary:hover:not(:disabled) { background: var(--action-hover); }
  .primary:active:not(:disabled) { background: var(--action-pressed); }

  .secondary { background: var(--bg-surface); color: var(--color-primary-600); border-color: var(--border); }
  .secondary:hover:not(:disabled) { background: var(--color-primary-50); }
  .secondary:active:not(:disabled) { background: var(--color-primary-50); border-color: var(--color-primary-600); }

  .ghost { background: transparent; color: var(--color-primary-600); }
  .ghost:hover:not(:disabled) { background: var(--color-primary-50); }
  .ghost:active:not(:disabled) { background: var(--color-primary-50); color: var(--color-primary-900); }

  .destructive { background: var(--bg-surface); color: var(--color-error-600); border-color: var(--color-error-600); }
  .destructive:hover:not(:disabled) { background: var(--color-error-50); }
  .destructive:active:not(:disabled) { background: var(--color-error-50); color: var(--color-error-700); border-color: var(--color-error-700); }

  .btn:disabled { background: var(--bg-subtle); color: var(--text-tertiary); border-color: var(--bg-subtle); cursor: not-allowed; }

  .spinner { width: 16px; height: 16px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: spin 1s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .btn:active:not(:disabled) { transform: none; }
    .spinner { animation: none; border-right-color: currentColor; opacity: 0.6; }
  }
</style>
