<script lang="ts">
  import CircleDashed from '@lucide/svelte/icons/circle-dashed';
  import Lock from '@lucide/svelte/icons/lock';
  import CircleCheck from '@lucide/svelte/icons/circle-check';
  import CircleX from '@lucide/svelte/icons/circle-x';
  import type { InvoiceStatus } from '$lib/types';

  let { status }: { status: InvoiceStatus } = $props();
  const icons = { Created: CircleDashed, Funded: Lock, Released: CircleCheck, Cancelled: CircleX };
  const Icon = $derived(icons[status]);
</script>

<!-- Colour is always paired with icon + label (never colour alone) -->
<span class="badge {status}"><Icon size={16} strokeWidth={2} aria-hidden="true" />{status}</span>

<style>
  .badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px 4px 8px; border-radius: var(--radius-full);
    font-size: 13px; font-weight: 500; line-height: 1.4; white-space: nowrap; transition: background-color var(--duration-base) var(--ease), color var(--duration-base) var(--ease); }
  .Created { background: var(--color-neutral-100); color: var(--color-neutral-700); }
  .Funded { background: var(--color-primary-50); color: var(--color-primary-700); }
  .Released { background: var(--color-success-50); color: var(--color-success-700); }
  .Cancelled { background: var(--color-error-50); color: var(--color-error-700); }
</style>
