<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import PanelLeft from '@lucide/svelte/icons/panel-left';
  import Ellipsis from '@lucide/svelte/icons/ellipsis';
  import LogOut from '@lucide/svelte/icons/log-out';
  import Logo from '../ui/Logo.svelte';
  import Avatar from '../ui/Avatar.svelte';
  import Button from '../ui/Button.svelte';
  import Modal from '../ui/Modal.svelte';
  import Skeleton from '../ui/Skeleton.svelte';
  import { navItems } from '$lib/config/navigation';
  import { pageHeader } from '$lib/stores/pageHeader.svelte';

  type Props = {
    user: { name: string; device?: string };
    /** Skeleton in the user block while the session loads */
    loading?: boolean;
    onsignout: () => void;
    children?: Snippet;
  };
  let { user, loading = false, onsignout, children }: Props = $props();

  let expanded = $state(false);   // tablet only: collapsible sidebar (72 ↔ 248)
  let moreOpen = $state(false);   // mobile "More" sheet
  let confirmOpen = $state(false);
  const path = $derived(page.url.pathname);
  const isActive = (href: string) => path === href || path.startsWith(href + '/');
  const tabs = navItems.slice(0, 4);
  const moreItems = navItems.slice(4);
</script>

<div class="shell" data-expanded={expanded}>
  <!-- Sidebar: tablet (collapsible) and desktop (persistent) -->
  <aside class="sidebar" aria-label="Primary">
    <a class="brand" href="/dashboard" aria-label="Amana home">
      <span class="logo-full"><Logo variant="full" height={28} /></span>
      <span class="logo-mark"><Logo variant="mark" height={28} /></span>
    </a>
    <nav>
      {#each navItems as item}
        {@const Icon = item.icon}
        <a href={item.href} class="nav" class:on={isActive(item.href)} aria-current={isActive(item.href) ? 'page' : undefined} title={item.label}>
          <Icon size={20} aria-hidden="true" /><span class="label">{item.label}</span>
        </a>
      {/each}
    </nav>
    <div class="user">
      {#if loading}
        <Skeleton variant="row" />
      {:else}
        <Avatar name={user.name} size={32} />
        <div class="who label"><b>{user.name}</b>{#if user.device}<small>{user.device}</small>{/if}</div>
        <span class="signout"><Button variant="ghost" size="sm" iconOnly iconLeft={LogOut} aria-label="Sign out" onclick={() => (confirmOpen = true)} /></span>
      {/if}
    </div>
    <button type="button" class="collapse" aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'} aria-expanded={expanded} onclick={() => (expanded = !expanded)}>
      <PanelLeft size={20} aria-hidden="true" />
    </button>
  </aside>

  <div class="main">
    <header class="topbar">
      <h1>{pageHeader.title}</h1>
      {#if pageHeader.action}<div class="action">{@render pageHeader.action()}</div>{/if}
    </header>
    <main class="content">{@render children?.()}</main>
  </div>

  <!-- Bottom tabs: mobile only -->
  <nav class="bottom" aria-label="Primary">
    {#each tabs as item}
      {@const Icon = item.icon}
      <a href={item.href} class="tab" class:on={isActive(item.href)} aria-current={isActive(item.href) ? 'page' : undefined}>
        <Icon size={20} aria-hidden="true" /><span>{item.label}</span>
      </a>
    {/each}
    <button type="button" class="tab" onclick={() => (moreOpen = true)} aria-haspopup="dialog"><Ellipsis size={20} aria-hidden="true" /><span>More</span></button>
  </nav>
</div>

<Modal bind:open={moreOpen} title="More">
  <div class="more">
    {#each moreItems as item}
      {@const Icon = item.icon}
      <a href={item.href} class="nav" onclick={() => (moreOpen = false)}><Icon size={20} aria-hidden="true" />{item.label}</a>
    {/each}
    <button type="button" class="nav" onclick={() => { moreOpen = false; confirmOpen = true; }}><LogOut size={20} aria-hidden="true" />Sign out</button>
  </div>
</Modal>

<Modal bind:open={confirmOpen} title="Sign out?">
  You can sign back in anytime with your fingerprint or face.
  {#snippet actions()}
    <Button variant="secondary" onclick={() => (confirmOpen = false)}>Stay signed in</Button>
    <Button onclick={() => { confirmOpen = false; onsignout(); }}>Sign out</Button>
  {/snippet}
</Modal>

<style>
  .shell { display: grid; grid-template-columns: auto 1fr; min-height: 100dvh; }
  .sidebar { position: sticky; top: 0; align-self: start; height: 100dvh; display: flex; flex-direction: column; gap: 4px; width: var(--sidebar-collapsed); padding: 16px 12px;
    background: var(--bg-surface); border-right: 1px solid var(--border-subtle); z-index: var(--z-nav); }
  .shell[data-expanded='true'] .sidebar { width: var(--sidebar-width); }
  .brand { display: flex; align-items: center; height: 44px; padding: 0 6px; margin-bottom: 12px; }
  .logo-full { display: none; } .shell[data-expanded='true'] .logo-full { display: block; } .shell[data-expanded='true'] .logo-mark { display: none; }
  nav { display: flex; flex-direction: column; gap: 4px; }
  .nav { display: flex; align-items: center; gap: 12px; height: 44px; padding: 0 12px; border: 0; background: none; width: 100%; border-radius: var(--radius-input);
    font: 500 15px var(--font-sans); color: var(--text-secondary); text-decoration: none; cursor: pointer; transition: background-color var(--duration-fast) var(--ease); }
  .nav:hover:not(.on) { background: var(--bg-subtle); }
  .nav.on { background: var(--bg-selected); color: var(--color-primary-700); font-weight: 600; }
  .label { display: none; } .shell[data-expanded='true'] .label { display: block; }
  .user { display: flex; align-items: center; gap: 8px; margin-top: auto; }
  .who { flex: 1; min-width: 0; flex-direction: column; } .who b { font-size: 14px; font-weight: 600; } .who small { font-size: 13px; color: var(--text-tertiary); }
  .shell[data-expanded='true'] .who { display: flex; }
  .signout { display: none; } .shell[data-expanded='true'] .signout { display: block; }
  .collapse { display: grid; place-items: center; width: 44px; height: 44px; background: none; border: 0; border-radius: var(--radius-input); color: var(--text-tertiary); cursor: pointer; }
  .collapse:hover { background: var(--bg-subtle); }

  .main { min-width: 0; display: flex; flex-direction: column; }
  .topbar { position: sticky; top: 0; z-index: var(--z-nav); display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding: calc(12px + env(safe-area-inset-top, 0px)) 16px 12px; background: var(--bg-page); }
  .topbar h1 { font-size: 24px; line-height: 1.25; font-weight: 600; letter-spacing: -0.005em; }
  .content { width: 100%; max-width: var(--content-max); margin-inline: auto; padding: 8px 16px calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px) + 24px); }

  .bottom { display: none; position: fixed; left: 0; right: 0; bottom: 0; z-index: var(--z-nav); height: calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px));
    padding-bottom: env(safe-area-inset-bottom, 0px); background: var(--bg-surface); border-top: 1px solid var(--border-subtle); }
  .tab { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-height: 44px; background: none; border: 0;
    font: 500 11px var(--font-sans); color: var(--text-tertiary); text-decoration: none; cursor: pointer; }
  .tab.on { color: var(--color-primary-700); }
  .more { display: flex; flex-direction: column; gap: 4px; margin: 0 -12px; }

  /* Mobile < 640: bottom tabs, no sidebar */
  @media (max-width: 639px) {
    .shell { grid-template-columns: 1fr; } .sidebar { display: none; } .bottom { display: flex; }
  }
  /* Tablet 640–1023: collapsible sidebar */
  @media (min-width: 640px) {
    .topbar { padding: calc(16px + env(safe-area-inset-top, 0px)) 24px 16px; } .content { padding: 8px 24px 32px; }
  }
  /* Desktop ≥ 1024: persistent sidebar, always expanded */
  @media (min-width: 1024px) {
    .sidebar { width: var(--sidebar-width); } .logo-full { display: block; } .logo-mark { display: none; }
    .label { display: block; } .who { display: flex; } .signout { display: block; } .collapse { display: none; }
    .topbar { padding-inline: 32px; } .content { padding: 8px 32px 40px; }
  }
</style>
