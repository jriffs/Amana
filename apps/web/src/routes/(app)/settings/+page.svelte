<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { dev } from '$app/environment';
  import { page } from '$app/state';
  import { PageHeader } from '$lib/components/layout';
  import { Avatar, Button, Card, ErrorState, Input, Modal, Skeleton } from '$lib/components/ui';
  import { SettingsStore, type SettingsMock } from '$lib/components/features/settings';
  import { routes } from '$lib/config/navigation';
  import CircleCheck from '@lucide/svelte/icons/circle-check';

  const store = new SettingsStore();
  // Dev only: /settings?mock=slow | error
  const mock = dev ? ((page.url.searchParams.get('mock') as SettingsMock) ?? undefined) : undefined;

  let language = $state('English');
  let currency = $state('USD');
  let confirmOpen = $state(false);
  const notifications = [
    { title: 'Payment received', text: 'When a client pays an invoice' },
    { title: 'Funds released', text: 'When a client releases a milestone' }
  ];

  onMount(() => { void store.load(mock); });
  // TODO(auth): end the Passkey session before navigating.
  function signOut() { confirmOpen = false; void goto(routes.welcome); }
</script>

<PageHeader title="Settings" />

<div class="settings reading-column">
  {#if store.status === 'loading'}
    <div class="stack" aria-busy="true" role="status" aria-label="Loading settings">
      <Skeleton variant="block" height={96} />
      <Skeleton variant="block" height={120} />
      <Skeleton variant="block" height={180} />
    </div>
  {:else if store.status === 'error'}
    <ErrorState onretry={() => store.load(mock)} />
  {:else}
    <Card padding="md">
      <div class="who"><Avatar name={store.data.name} size={56} /><div><h2 class="text-h3">{store.data.name}</h2><p class="text-label">Signed in with Passkey</p></div></div>
    </Card>

    <Card padding="md" as="section" aria-labelledby="passkey-title">
      <h2 class="text-h3" id="passkey-title">Passkey</h2>
      <div class="row">
        <div><strong>{store.data.device}</strong><p class="small">Your passkey stays on your device. Amana never sees your fingerprint or face.</p></div>
        <span class="chip on"><CircleCheck size={16} aria-hidden="true" />This device</span>
      </div>
    </Card>

    <Card padding="md" as="section" aria-labelledby="locale-title">
      <h2 class="text-h3" id="locale-title">Language and currency</h2>
      <div class="fields">
        <Input label="Language" bind:value={language} disabled helper="Coming soon" />
        <Input label="Display currency" bind:value={currency} disabled helper="Coming soon" />
      </div>
    </Card>

    <Card padding="md" as="section" aria-labelledby="notif-title">
      <h2 class="text-h3" id="notif-title">Notifications</h2>
      <ul>
        {#each notifications as n}
          <li class="row"><div><strong>{n.title}</strong><p class="small">{n.text}</p></div><span class="chip">Coming soon</span></li>
        {/each}
      </ul>
    </Card>

    <div><Button variant="secondary" onclick={() => (confirmOpen = true)}>Sign out</Button></div>
  {/if}
</div>

<Modal bind:open={confirmOpen} title="Sign out of Amana?">
  <p>You can sign back in anytime with your fingerprint or face.</p>
  {#snippet actions()}
    <Button variant="secondary" onclick={() => (confirmOpen = false)}>Cancel</Button>
    <Button onclick={signOut}>Sign out</Button>
  {/snippet}
</Modal>

<style>
  .settings, .stack { display: flex; flex-direction: column; gap: var(--space-4); }
  .who { display: flex; align-items: center; gap: var(--space-4); }
  .row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); padding-block: 14px; border-bottom: 1px solid var(--border-subtle); }
  .row:last-child { border-bottom: 0; padding-bottom: 0; }
  ul { list-style: none; margin: 0; padding: 0; }
  strong { font-weight: 600; font-size: 15px; }
  .small { font-size: 13px; color: var(--text-secondary); margin: 0; }
  .fields { display: flex; flex-direction: column; gap: var(--space-4); margin-top: var(--space-3); }
  .chip { display: inline-flex; align-items: center; gap: 6px; flex: none; padding: 4px 12px; border-radius: var(--radius-full); font-size: 13px; font-weight: 500; background: var(--bg-subtle); color: var(--text-secondary); }
  .chip.on { background: var(--color-primary-50); color: var(--color-primary-700); padding-left: 8px; }
</style>
