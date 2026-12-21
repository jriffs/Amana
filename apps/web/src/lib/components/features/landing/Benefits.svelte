<script lang="ts">
  import { Card } from '$lib/components/ui';
  import Section from './Section.svelte';
  import TrendingUp from '@lucide/svelte/icons/trending-up';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';
  import Link from '@lucide/svelte/icons/link';
  import PiggyBank from '@lucide/svelte/icons/piggy-bank';

  const items = [
    { icon: TrendingUp, title: 'Earn while you work', text: 'Money held in escrow earns instead of sitting idle.' },
    { icon: ShieldCheck, title: 'No seed phrase', text: 'Sign in with a fingerprint or face. No extra fees to top up.' },
    { icon: Link, title: 'One-click client payment', text: 'Clients pay from the wallet they already use.' },
    { icon: PiggyBank, title: 'Auto-save', text: 'Split every payment between spending and savings.' }
  ];
</script>

<Section title="Why freelancers choose Amana">
  <ul>
    {#each items as b}
      <li>
        <Card padding="md">
          <span class="ico"><b.icon size={24} aria-hidden="true" /></span>
          <h3 class="text-h3">{b.title}</h3>
          <p>{b.text}</p>
        </Card>
      </li>
    {/each}
  </ul>
</Section>

<style>
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-4); }
  li > :global(*) { height: 100%; }
  .ico { color: var(--color-primary-600); display: inline-flex; margin-bottom: var(--space-2); }
  h3 { font-size: 18px; margin: 0; }
  p { margin: var(--space-2) 0 0; font-size: 14px; color: var(--text-secondary); }
  @media (min-width: 640px) { ul { grid-template-columns: 1fr 1fr; gap: var(--space-6); } }
  @media (min-width: 1024px) { ul { grid-template-columns: repeat(4, 1fr); } }
</style>
