<script lang="ts" module>
  export interface TabItem { id: string; label: string; count?: number }
</script>

<script lang="ts">
  import { tick } from 'svelte';
  type Props = { tabs: TabItem[]; value?: string; onchange?: (id: string) => void; label?: string;
    /** Give the content panel id="{idPrefix}-panel" role="tabpanel" aria-labelledby="{idPrefix}-tab-{value}" */ idPrefix?: string };
  let { tabs, value = $bindable(''), onchange, label = 'Filter', idPrefix = 'tabs' }: Props = $props();
  let list: HTMLElement | undefined = $state();
  const active = $derived(value || tabs[0]?.id);

  async function select(id: string, focus = false) {
    value = id; onchange?.(id);
    if (focus) { await tick(); list?.querySelector<HTMLElement>(`[data-id="${id}"]`)?.focus(); }
  }
  function onkeydown(e: KeyboardEvent) {
    const i = tabs.findIndex((t) => t.id === active);
    const next = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault(); select(tabs[next].id, true);
  }
</script>

<div class="tabs" role="tablist" aria-label={label} bind:this={list} {onkeydown}>
  {#each tabs as t}
    <button role="tab" type="button" class="tab" class:on={t.id === active} data-id={t.id}
      id="{idPrefix}-tab-{t.id}" aria-selected={t.id === active} aria-controls="{idPrefix}-panel"
      tabindex={t.id === active ? 0 : -1} onclick={() => select(t.id)}>
      {t.label}{#if t.count !== undefined}<span class="count tabular">{t.count}</span>{/if}
    </button>
  {/each}
</div>

<style>
  .tabs { display: flex; gap: 4px; max-width: 100%; overflow-x: auto; scrollbar-width: none; }
  .tabs::-webkit-scrollbar { display: none; }
  .tab { display: inline-flex; align-items: center; gap: 6px; flex: none; height: 44px; padding: 0 14px; background: transparent; border: 0; border-radius: var(--radius-input);
    font-size: 14px; font-weight: 500; color: var(--text-secondary); white-space: nowrap; cursor: pointer; transition: background-color var(--duration-fast) var(--ease); }
  .tab:hover:not(.on) { background: var(--bg-subtle); }
  .tab.on { background: var(--bg-selected); color: var(--color-primary-700); font-weight: 600; }
  .count { padding: 0 8px; line-height: 20px; font-size: 12px; font-weight: 500; background: var(--bg-subtle); border-radius: var(--radius-full); }
  .on .count { background: var(--bg-surface); }
</style>
