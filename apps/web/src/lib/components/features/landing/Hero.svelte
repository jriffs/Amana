<script lang="ts">
  import { Button, Illustration } from '$lib/components/ui';
  import { routes } from '$lib/config/navigation';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';
</script>

<section class="hero">
  <div class="wrap">
    <div class="copy">
      <h1 class="text-display">Get paid across borders. Earn while you work.</h1>
      <p>Your client pays in USDC. You get paid, and your savings earn while the work is in progress.</p>
      <div class="actions">
        <Button size="lg" href={routes.welcome} iconLeft={ShieldCheck}>Start with Passkey</Button>
        <Button size="lg" variant="secondary" href="#how-it-works">How it works</Button>
      </div>
    </div>
    <div class="art"><Illustration name="landing-globe" /></div>
  </div>
</section>

<style>
  .hero { background: var(--bg-surface); padding-block: var(--space-8, 32px); }
  .wrap { display: grid; gap: var(--space-8, 32px); align-items: center; max-width: var(--content-max); margin-inline: auto; padding-inline: var(--space-4); }
  .copy { display: flex; flex-direction: column; gap: var(--space-4); }
  h1 { font-size: 32px; }
  p { max-width: 520px; font-size: 18px; color: var(--text-secondary); }
  .actions { display: flex; flex-direction: column; gap: var(--space-3); margin-top: var(--space-2); }
  .art { display: flex; justify-content: center; padding: var(--space-6); background: var(--color-primary-50); border-radius: var(--radius-modal); }
  @media (min-width: 640px) { .wrap { padding-inline: var(--space-6); } .actions { flex-direction: row; } .hero { padding-block: var(--space-12, 48px); } h1 { font-size: 40px; } }
  @media (min-width: 1024px) { .wrap { grid-template-columns: 1.2fr 1fr; padding-inline: var(--space-8, 32px); } .hero { padding-block: 80px; } h1 { font-size: 48px; } }
</style>
