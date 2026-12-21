<script lang="ts">
  import { Button } from '$lib/components/ui';
  import { routes } from '$lib/config/navigation';
</script>

<section>
  <div class="in">
    <h2 class="text-h1">Ready to get paid?</h2>
    <p>Create your account in seconds. No passwords. No seed phrase.</p>
    <Button size="lg" variant="secondary" href={routes.welcome}>Start with Passkey</Button>
  </div>
</section>

<style>
  section { background: var(--color-primary-600); color: #fff; padding: 40px var(--space-4); text-align: center; }
  .in { display: flex; flex-direction: column; align-items: center; gap: var(--space-4); max-width: 640px; margin-inline: auto; }
  p { color: var(--color-primary-50); }
  @media (min-width: 1024px) { section { padding-block: 64px; } }
</style>
