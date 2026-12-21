<script lang="ts">
  import type { Snippet } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import X from '@lucide/svelte/icons/x';

  type Props = {
    open?: boolean;
    title: string;
    /** false for flows that must not be dismissed by Esc / backdrop (still has no close button) */
    dismissible?: boolean;
    onclose?: () => void;
    children?: Snippet;
    /** Footer row, right-aligned. Put <Button>s here. */
    actions?: Snippet;
  };
  let { open = $bindable(false), title, dismissible = true, onclose, children, actions }: Props = $props();

  const id = $props.id();
  let dialog: HTMLDialogElement | undefined = $state();
  let closing = $state(false);

  // Native <dialog>: focus trap, Esc, inert background and focus restore are built in.
  $effect(() => {
    if (!dialog) return;
    if (open && !dialog.open) { closing = false; dialog.showModal(); }
    else if (!open && dialog.open) dialog.close();
  });
  $effect(() => {
    if (!open) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = prev; };
  });

  function requestClose() {
    if (!dialog?.open || closing) return;
    closing = true;
    setTimeout(() => { closing = false; open = false; onclose?.(); }, prefersReducedMotion.current ? 150 : 250);
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} class:closing aria-labelledby="{id}-title"
  oncancel={(e) => { e.preventDefault(); if (dismissible) requestClose(); }}
  onclick={(e) => { if (dismissible && e.target === dialog) requestClose(); }}
  onclose={() => { if (open) open = false; }}>
  <div class="panel">
    <div class="head">
      <h2 id="{id}-title">{title}</h2>
      {#if dismissible}<button type="button" class="close" aria-label="Close" onclick={requestClose}><X size={20} aria-hidden="true" /></button>{/if}
    </div>
    <div class="body">{@render children?.()}</div>
    {#if actions}<div class="actions">{@render actions()}</div>{/if}
  </div>
</dialog>

<style>
  dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: transparent; color: inherit; align-items: center; justify-content: center; z-index: var(--z-modal); }
  dialog[open] { display: flex; }
  dialog::backdrop { background: rgba(10, 10, 10, 0.4); animation: fade-in var(--duration-base) var(--ease); }
  dialog.closing::backdrop { animation: fade-out var(--duration-base) var(--ease) forwards; }
  .panel { display: flex; flex-direction: column; gap: 12px; width: min(480px, calc(100% - 32px)); max-height: calc(100dvh - 64px); overflow: auto; padding: 24px;
    background: var(--bg-surface); border-radius: var(--radius-modal); box-shadow: var(--shadow-raised); animation: rise var(--duration-base) var(--ease); }
  .closing .panel { animation: rise-out var(--duration-base) var(--ease) forwards; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  h2 { font-size: 20px; line-height: 1.3; font-weight: 600; }
  .close { display: grid; place-items: center; width: 44px; height: 44px; margin: -8px -8px -8px 0; background: none; border: 0; border-radius: var(--radius-input); color: var(--text-tertiary); cursor: pointer; }
  .close:hover { background: var(--bg-subtle); }
  .body { font-size: 14px; color: var(--text-secondary); }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; margin-top: 4px; }

  /* Below 640px this is a bottom sheet */
  @media (max-width: 639px) {
    dialog { align-items: flex-end; }
    .panel { width: 100%; max-height: 90dvh; padding: 20px 20px calc(24px + env(safe-area-inset-bottom, 0px)); border-radius: var(--radius-modal) var(--radius-modal) 0 0; animation: slide-up var(--duration-base) var(--ease); }
    .closing .panel { animation: slide-down var(--duration-base) var(--ease) forwards; }
  }
  @keyframes fade-in { from { opacity: 0; } } @keyframes fade-out { to { opacity: 0; } }
  @keyframes rise { from { opacity: 0; transform: translateY(8px); } } @keyframes rise-out { to { opacity: 0; transform: translateY(8px); } }
  @keyframes slide-up { from { transform: translateY(100%); } } @keyframes slide-down { to { transform: translateY(100%); } }
  /* Reduced motion: fade only. Declared last so it wins over the sheet rules above. */
  @media (prefers-reduced-motion: reduce) {
    .panel { animation: fade-in 150ms linear; }
    .closing .panel { animation: fade-out 150ms linear forwards; }
    dialog::backdrop { animation-duration: 150ms; } dialog.closing::backdrop { animation-duration: 150ms; }
  }
</style>
