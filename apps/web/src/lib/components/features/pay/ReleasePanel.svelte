<script lang="ts">
  import { Button, Card, Input, Tabs } from '$lib/components/ui';
  import type { ReleaseStore } from './pay.svelte';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';

  let { store, onrelease }: { store: ReleaseStore; onrelease: () => void } = $props();
  const tabs = [{ id: 'passkey', label: 'Use Passkey' }, { id: 'secret', label: 'Use claim secret' }];
  // Typing again clears the previous "invalid secret" message.
  $effect(() => { void store.secret; store.secretError = undefined; });
</script>

<Card padding="md">
  <h2 class="text-h3">How do you want to release?</h2>
  <div class="tabs"><Tabs {tabs} bind:value={store.method} label="Release method" idPrefix="release" /></div>
  <div id="release-panel" role="tabpanel" aria-labelledby="release-tab-{store.method}" class="body">
    {#if store.method === 'passkey'}
      <p class="small">Confirm with your fingerprint or face. No claim secret needed.</p>
      <Button variant="secondary" fullWidth iconLeft={ShieldCheck} loading={store.claiming} disabled={store.claimed} onclick={() => store.claim()}>
        {store.claimed ? 'Claimed as releaser' : 'Claim as releaser'}
      </Button>
    {:else}
      <Input label="Claim secret" variant="secret" bind:value={store.secret} error={store.secretError} helper="The secret your freelancer shared with you." placeholder="amn_…" />
    {/if}
    <Button size="lg" fullWidth disabled={!store.canRelease} onclick={onrelease}>Release funds</Button>
  </div>
</Card>

<style>
  .tabs { margin: var(--space-3) 0; }
  .body { display: flex; flex-direction: column; gap: var(--space-3); }
  .small { font-size: 14px; color: var(--text-secondary); }
</style>
