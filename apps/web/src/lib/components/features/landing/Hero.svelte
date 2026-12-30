<script lang="ts">
  import { Button } from '$lib/components/ui';
  import art from '$lib/assets/illustrations/illustration-landing-hero.svg?url';
  import { routes } from '$lib/config/navigation';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';
</script>

<section class="hero">
  <div class="wrap">
    <div class="copy">
      <span class="eyebrow">Built for Nigerian freelancers</span>
      <h1 class="text-display">Escrow for Nigerian freelancers. Get paid when the work is done.</h1>
      <p>Send an invoice and your client pays in USDC, even from another chain. Amana holds the money safely on Stellar until you deliver. Your client releases it, or opt-in AI-assisted auto-release can. Part of every payment goes to savings.</p>
      <p class="soon"><strong>Coming very soon:</strong> Amana for artisans, such as plumbers, tailors and electricians.</p>
      <div class="actions">
        <Button size="lg" href={routes.welcome} iconLeft={ShieldCheck}>Start with Passkey</Button>
        <Button size="lg" variant="secondary" href="#how-it-works">How it works</Button>
      </div>
    </div>
    <div class="art"><img src={art} alt="" width="1200" height="600" fetchpriority="high" /></div>
  </div>
</section>

<style>
  .hero { background: linear-gradient(135deg, var(--bg-surface) 40%, var(--color-primary-50)); overflow: hidden; }
  .wrap { display: grid; align-items: center; }
  /* The picture leads on small screens. The crop drops the illustration's empty left third. */
  .art { order: -1; min-width: 0; }
  img { display: block; width: 100%; height: auto; aspect-ratio: 4 / 3; object-fit: cover; object-position: 92% center; }
  .copy { display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-6) var(--space-4) var(--space-8); }
  h1 { font-size: 32px; }
  .eyebrow { align-self: flex-start; padding: 6px 12px; font-size: 14px; font-weight: 600; color: var(--color-primary-700); background: var(--color-primary-50); border-radius: var(--radius-full); }
  p { max-width: 520px; font-size: 18px; color: var(--text-secondary); }
  .soon { font-size: 15px; }
  .actions { display: flex; flex-direction: column; gap: var(--space-3); margin-top: var(--space-2); }
  @media (min-width: 640px) { .copy { padding-inline: var(--space-6); } .actions { flex-direction: row; } h1 { font-size: 40px; } img { aspect-ratio: 3 / 2; } }
  @media (min-width: 1024px) {
    /* Text 45%, illustration 55%, running to the screen edge. */
    .wrap { grid-template-columns: 45fr 55fr; min-height: min(760px, calc(100svh - 72px)); }
    .art { order: 0; }
    img { aspect-ratio: 4 / 3; max-height: 82svh; mask-image: linear-gradient(to right, transparent, #000 6%); }
    .copy { justify-self: end; max-width: 600px; padding: var(--space-8) var(--space-6) var(--space-8) var(--space-8); }
  }
  @media (min-width: 1280px) { h1 { font-size: 48px; } }
</style>
