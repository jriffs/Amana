import type { Snippet } from 'svelte';

/** Set by <PageHeader>; read by <AppShell>. Pages never render their own top bar. */
class PageHeaderStore {
  title = $state('');
  action = $state.raw<Snippet | undefined>(undefined);
}
export const pageHeader = new PageHeaderStore();
