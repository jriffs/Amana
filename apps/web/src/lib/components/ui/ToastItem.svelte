<script lang="ts">
  import { onMount } from 'svelte';
  import CircleCheck from '@lucide/svelte/icons/circle-check';
  import CircleAlert from '@lucide/svelte/icons/circle-alert';
  import Info from '@lucide/svelte/icons/info';
  import X from '@lucide/svelte/icons/x';
  import { toast, type ToastData } from '$lib/stores/toast.svelte';

  let { item }: { item: ToastData } = $props();
  const Icon = $derived({ success: CircleCheck, error: CircleAlert, info: Info }[item.kind]);

  // Auto-dismiss (4.5s) that pauses on hover / focus.
  let remaining = item.duration, startedAt = 0, timer: ReturnType<typeof setTimeout>;
  const start = () => { startedAt = Date.now(); timer = setTimeout(() => toast.dismiss(item.id), remaining); };
  const pause = () => { clearTimeout(timer); remaining -= Date.now() - startedAt; };
  onMount(() => { start(); return () => clearTimeout(timer); });
</script>

<div class="toast {item.kind}" role={item.kind === 'error' ? 'alert' : 'status'}
  onmouseenter={pause} onmouseleave={start} onfocusin={pause} onfocusout={start}>
  <span class="icon"><Icon size={20} aria-hidden="true" /></span>
  <p>{item.message}</p>
  <button type="button" class="x" aria-label="Dismiss" onclick={() => toast.dismiss(item.id)}><X size={16} aria-hidden="true" /></button>
</div>

<style>
  .toast { display: flex; align-items: center; gap: 10px; padding: 12px 8px 12px 14px; background: var(--bg-surface); border-radius: 12px; border-left: 4px solid; box-shadow: var(--shadow-raised); font-size: 14px; }
  .success { border-color: var(--color-success-600); } .success .icon { color: var(--color-success-600); }
  .error { border-color: var(--color-error-600); } .error .icon { color: var(--color-error-600); }
  .info { border-color: var(--color-info-500); } .info .icon { color: var(--color-info-500); }
  .icon { display: flex; flex: none; } p { flex: 1; margin: 0; }
  .x { display: grid; place-items: center; width: 44px; height: 44px; margin: -8px 0; background: none; border: 0; border-radius: var(--radius-input); color: var(--text-tertiary); cursor: pointer; }
</style>
