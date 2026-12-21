<script lang="ts">
  import Button from './Button.svelte';
  import Copy from '@lucide/svelte/icons/copy';
  import Check from '@lucide/svelte/icons/check';

  type Props = {
    value: string;
    label?: string;
    copiedLabel?: string;
    /** Icon only (used inside AddressDisplay). Then ariaLabel is required. */
    iconOnly?: boolean;
    ariaLabel?: string;
    variant?: 'secondary' | 'ghost';
    onCopy?: () => void;
  };
  let { value, label = 'Copy', copiedLabel = 'Copied!', iconOnly = false, ariaLabel, variant = 'secondary', onCopy }: Props = $props();

  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout>;

  async function copy() {
    try { await navigator.clipboard.writeText(value); }
    catch {
      const ta = document.createElement('textarea');
      ta.value = value; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    copied = true; onCopy?.();
    clearTimeout(timer);
    timer = setTimeout(() => (copied = false), 2000); // "Copied!" holds 2s
  }
</script>

<Button {variant} size="sm" {iconOnly} onclick={copy} aria-label={iconOnly ? ariaLabel ?? label : undefined}>
  <span class="icons" aria-hidden="true">
    <span class="i" class:hide={copied}><Copy size={16} /></span>
    <span class="i" class:show={copied}><Check size={16} /></span>
  </span>
  {#if !iconOnly}{copied ? copiedLabel : label}{/if}
</Button>
<span class="sr-only" role="status">{copied ? 'Copied to clipboard' : ''}</span>

<style>
  .icons { position: relative; display: inline-block; width: 16px; height: 16px; }
  .i { position: absolute; inset: 0; display: grid; place-items: center; transition: opacity var(--duration-fast) var(--ease); }
  .i:first-child.hide { opacity: 0; }
  .i:last-child { opacity: 0; } .i:last-child.show { opacity: 1; }
</style>
