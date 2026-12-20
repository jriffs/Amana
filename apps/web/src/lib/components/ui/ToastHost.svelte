<script lang="ts">
  import { fly, fade } from 'svelte/transition';
  import { prefersReducedMotion } from 'svelte/motion';
  import { toast } from '$lib/stores/toast.svelte';
  import { ease } from '$lib/utils/motion';
  import ToastItem from './ToastItem.svelte';
</script>

<!-- Mount ONCE in the root +layout.svelte. Trigger with toast.success() etc. -->
<div class="region" role="region" aria-label="Notifications">
  {#each toast.items as item (item.id)}
    <div class="slot"
      in:fly={{ y: prefersReducedMotion.current ? 0 : 8, duration: prefersReducedMotion.current ? 150 : 250, easing: ease }}
      out:fade={{ duration: 150, easing: ease }}>
      <ToastItem {item} />
    </div>
  {/each}
</div>

<style>
  .region { position: fixed; z-index: var(--z-toast); left: 16px; right: 16px; display: flex; flex-direction: column; gap: 8px; pointer-events: none;
    bottom: calc(var(--bottom-nav-height) + 16px + env(safe-area-inset-bottom, 0px)); }
  .slot { pointer-events: auto; }
  @media (min-width: 640px) { .region { left: auto; right: 24px; bottom: 24px; width: 360px; } }
</style>
