<script lang="ts">
  import { Button, Logo } from '$lib/components/ui';
  import { routes } from '$lib/config/navigation';
</script>

<header>
  <div class="wrap">
    <a href={routes.landing} aria-label="Amana home"><Logo height={28} /></a>
    <Button variant="secondary" size="sm" href={routes.welcome}>Sign in with Passkey</Button>
  </div>
</header>

<style>
  header { background: var(--bg-surface); border-bottom: 1px solid var(--border-subtle); }
  .wrap { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); min-height: 64px; max-width: var(--content-max); margin-inline: auto; padding-inline: var(--space-4); }
  a { display: inline-flex; min-height: 44px; align-items: center; }
  @media (min-width: 640px) { .wrap { padding-inline: var(--space-6); } }
  @media (min-width: 1024px) { .wrap { padding-inline: var(--space-8); } }
</style>
