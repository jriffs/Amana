<script lang="ts" module>
  import type { InvoiceStatus } from '$lib/types';
  export interface TimelineEvent { status: InvoiceStatus; /** pre-formatted with formatDateTime() */ time: string; note?: string; label?: string }
</script>

<script lang="ts">
  import CircleDashed from '@lucide/svelte/icons/circle-dashed';
  import Lock from '@lucide/svelte/icons/lock';
  import CircleCheck from '@lucide/svelte/icons/circle-check';
  import CircleX from '@lucide/svelte/icons/circle-x';

  let { events }: { events: TimelineEvent[] } = $props();
  const icons = { Created: CircleDashed, Funded: Lock, Released: CircleCheck, Cancelled: CircleX };
</script>

<ol class="tl">
  {#each events as e}
    {@const Icon = icons[e.status]}
    <li class="ev">
      <span class="dot {e.status}"><Icon size={16} strokeWidth={2} aria-hidden="true" /></span>
      <div><b>{e.label ?? e.status}</b><small>{e.time}{e.note ? ` · ${e.note}` : ''}</small></div>
    </li>
  {/each}
</ol>

<style>
  .tl { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  .ev { position: relative; display: flex; gap: 12px; padding-bottom: 16px; }
  .ev:not(:last-child)::before { content: ''; position: absolute; left: 15px; top: 32px; bottom: 0; width: 2px; background: var(--border-subtle); }
  .dot { display: grid; place-items: center; flex: none; width: 32px; height: 32px; border-radius: 50%; }
  .Created { background: var(--color-neutral-100); color: var(--color-neutral-700); }
  .Funded { background: var(--color-primary-50); color: var(--color-primary-700); }
  .Released { background: var(--color-success-50); color: var(--color-success-700); }
  .Cancelled { background: var(--color-error-50); color: var(--color-error-700); }
  b { display: block; font-size: 14px; font-weight: 600; } small { font-size: 13px; color: var(--text-tertiary); }
</style>
