<script lang="ts">
  import { goto } from '$app/navigation';
  import { AppShell } from '$lib/components/layout';
  import { sampleUser } from '$lib/fixtures/sample';
  import { routes } from '$lib/config/navigation';

  let { children } = $props();
  // TODO(auth): replace with the real Passkey session user and sign-out.
  const user = sampleUser;
</script>

<AppShell {user} onsignout={() => goto(routes.welcome)}>
  {@render children()}
</AppShell>
