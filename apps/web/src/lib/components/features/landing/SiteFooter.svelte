<script lang="ts">
  import { Logo } from '$lib/components/ui';
  import { routes } from '$lib/config/navigation';
</script>

<footer>
  <div class="wrap">
    <Logo height={28} />
    <p>Amana — Trust, made productive.</p>
    <a href="#how-it-works">How it works</a>
    <a href={routes.welcome}>Sign in with Passkey</a>
  </div>
</footer>

<style>
  footer { background: var(--bg-surface); border-top: 1px solid var(--border-subtle); padding: var(--space-8, 32px) var(--space-4); }
  .wrap { display: flex; flex-direction: column; gap: var(--space-3); max-width: var(--content-max); margin-inline: auto; font-size: 14px; color: var(--text-secondary); }
  a { display: inline-flex; align-items: center; min-height: 44px; color: var(--color-primary-700); }
  @media (min-width: 640px) { .wrap { flex-direction: row; align-items: center; justify-content: space-between; } }
</style>
