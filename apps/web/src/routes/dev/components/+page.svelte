<script lang="ts">
  /* Dev-only gallery: every A2 component in its states. Use it to eyeball changes and as a copy-paste reference.
     Remove or guard this route before production. */
  import Plus from '@lucide/svelte/icons/plus';
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import TrendingUp from '@lucide/svelte/icons/trending-up';
  import {
    AddressDisplay, Avatar, Button, Card, CopyButton, EmptyState, ErrorState, Illustration, Input, Logo, Modal, MoneyText,
    NetworkSelector, SaveRatioControl, Skeleton, StatCard, StatusBadge, Tabs, Timeline, YieldBadge, toast
  } from '$lib/components/ui';
  import { INVOICE_STATUSES } from '$lib/types';
  import { formatDateTime } from '$lib/utils/format';
  import { sampleInvoices, sampleClaimSecret, samplePayLink } from '$lib/fixtures/sample';

  let amount = $state('1,000.00');
  let desc = $state('');
  let secret = $state(sampleClaimSecret);
  let ratio = $state(20);
  let network = $state('base');
  let tab = $state('all');
  let modalOpen = $state(false);
  let loading = $state(false);
  const numeric = $derived(Number(amount.replace(/,/g, '')) || 0);
  const tabs = [{ id: 'all', label: 'All', count: 4 }, { id: 'Created', label: 'Created', count: 1 }, { id: 'Funded', label: 'Funded', count: 1 }, { id: 'Released', label: 'Released', count: 1 }, { id: 'Cancelled', label: 'Cancelled', count: 1 }];
  const events = [{ status: 'Created' as const, time: formatDateTime('2026-12-02T09:10:00') }, { status: 'Funded' as const, time: formatDateTime('2026-12-05T14:20:00'), note: 'Payment received' }];
  function fakeSubmit() { loading = true; setTimeout(() => { loading = false; toast.success('Invoice created'); }, 1200); }
</script>

<svelte:head><title>Components · Amana (dev)</title></svelte:head>

<div class="wrap">
  <Logo height={32} />
  <h1 class="text-h1">Component gallery</h1>

  <section><h2 class="text-h2">Button</h2>
    <div class="row">
      <Button>Create invoice</Button><Button variant="secondary">Copy link</Button><Button variant="ghost">Cancel</Button><Button variant="destructive">Cancel invoice</Button>
      <Button disabled>Disabled</Button><Button {loading} onclick={fakeSubmit}>Submit (loading demo)</Button>
      <Button size="sm" variant="secondary">Small</Button><Button size="lg" iconRight={ArrowRight}>Start with Passkey</Button>
      <Button iconLeft={Plus}>With icon</Button><Button iconOnly iconLeft={Plus} aria-label="Add" />
    </div></section>

  <section><h2 class="text-h2">Input</h2>
    <div class="grid">
      <Input label="Amount" variant="money" bind:value={amount} helper="You receive 800.00 liquid" />
      <Input label="Amount" variant="money" value="0.00" error="Enter an amount above 0.00" />
      <Input label="Description" bind:value={desc} placeholder="Brand identity — milestone 2" maxlength={80} counter helper="Optional" />
      <Input label="Claim secret" variant="secret" bind:value={secret} helper="Share only with your client" readonly />
      <Input label="Locked" value="Logo revisions" disabled />
    </div></section>

  <section><h2 class="text-h2">Money, badges</h2>
    <div class="row">
      <MoneyText value={1240.5} size="xl" /><MoneyText value={2.184} tone="yield" showSign size="lg" /><MoneyText value={860} tone="muted" />
      {#each INVOICE_STATUSES as s}<StatusBadge status={s} />{/each}<YieldBadge amount={2.184} />
    </div></section>

  <section><h2 class="text-h2">Cards</h2>
    <div class="grid">
      <StatCard label="Liquid balance" value={1240.5} /><StatCard label="Savings" value={860} yieldAmount={14.2731} icon={TrendingUp} valueSize="xl" />
      <StatCard label="Active invoices" value={1} format="count" /><StatCard label="Estimated yield" value={14.2731} trend="+0.9% this week" /><StatCard label="Loading" loading />
      <Card padding="lg" href="/dev/components">Interactive card (link)</Card>
    </div></section>

  <section><h2 class="text-h2">SaveRatioControl</h2>
    <div class="narrow"><SaveRatioControl amount={numeric} bind:value={ratio} /></div></section>

  <section><h2 class="text-h2">Copy, address, network</h2>
    <div class="row"><CopyButton value={samplePayLink} label="Copy link" /><AddressDisplay address="CBQ7H3KZ2N4PX9D5W6M8AYVLJ2RT3UEFGSHCDKXB5X4KD" /><AddressDisplay address="0x71C7656EC7ab88b098defB751B7401B5f6d8976F" /></div>
    <p class="text-small">Selected: {network}</p><NetworkSelector bind:value={network} /></section>

  <section><h2 class="text-h2">Tabs, timeline, avatar</h2>
    <Tabs {tabs} bind:value={tab} idPrefix="gallery" /><div class="spacer"></div>
    <Timeline {events} /><div class="row"><Avatar name="Adaeze Okafor" size={32} /><Avatar name="Adaeze Okafor" size={40} /><Avatar name="Adaeze Okafor" size={56} /></div></section>

  <section><h2 class="text-h2">States</h2>
    <div class="grid">
      <Card><EmptyState illustration="empty-dashboard" title="You’re ready" description="Create your first invoice." >{#snippet action()}<Button iconLeft={Plus}>Create invoice</Button>{/snippet}</EmptyState></Card>
      <Card><ErrorState onretry={() => toast.info('Retrying…')} supportHref="mailto:support@amana.app" /></Card>
      <Card><Skeleton variant="row" /><div class="spacer"></div><Skeleton variant="text" lines={3} /></Card>
    </div></section>

  <section><h2 class="text-h2">Modal / Sheet and Toast</h2>
    <div class="row"><Button variant="secondary" onclick={() => (modalOpen = true)}>Open modal</Button>
      <Button variant="ghost" onclick={() => toast.success('Invoice created')}>Success toast</Button>
      <Button variant="ghost" onclick={() => toast.error('We couldn’t create this invoice. Nothing was charged. Try again.')}>Error toast</Button>
      <Button variant="ghost" onclick={() => toast.info('Payment is being processed — this can take a minute.')}>Info toast</Button></div>
    <Modal bind:open={modalOpen} title="Cancel this invoice?">
      {sampleInvoices[2].id} will stop accepting payments.
      {#snippet actions()}<Button variant="secondary" onclick={() => (modalOpen = false)}>Keep invoice</Button><Button variant="destructive" onclick={() => (modalOpen = false)}>Cancel invoice</Button>{/snippet}
    </Modal></section>

  <section><h2 class="text-h2">Illustrations</h2>
    <div class="row">{#each ['empty-dashboard', 'empty-invoices', 'empty-savings', 'payment-success', 'already-paid', 'error', 'onboarding-hero', 'landing-globe'] as n}<Illustration name={n as never} />{/each}</div></section>
</div>

<style>
  .wrap { max-width: 1120px; margin: 0 auto; padding: 24px 16px 96px; display: flex; flex-direction: column; gap: 40px; }
  section { display: flex; flex-direction: column; gap: 16px; }
  .row { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; align-items: start; }
  .narrow { max-width: 340px; } .spacer { height: 16px; }
</style>
