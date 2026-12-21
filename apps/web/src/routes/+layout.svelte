<script lang="ts">
  import '../app.css';
  // Self-hosted Outfit, Latin only, weights per spec 2.2 (font-display: swap is set by Fontsource).
  import '@fontsource/outfit/latin-400.css';
  import '@fontsource/outfit/latin-500.css';
  import '@fontsource/outfit/latin-600.css';
  import '@fontsource/outfit/latin-700.css';
  import { onNavigate } from '$app/navigation';
  import { ToastHost } from '$lib/components/ui';

  let { children } = $props();

  // Page change = 150ms cross-fade (Section 6). Skipped when the browser lacks View Transitions.
  onNavigate((nav) => {
    if (!document.startViewTransition) return;
    return new Promise((resolve) => {
      document.startViewTransition(async () => { resolve(); await nav.complete; });
    });
  });
</script>

{@render children()}
<ToastHost />
