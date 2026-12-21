<script lang="ts">
  import type { Snippet } from 'svelte';
  import { pageHeader } from '$lib/stores/pageHeader.svelte';
  /** Put ONE of these at the top of every page inside (app). It fills the AppShell top bar:
   *  page title + at most one primary action (e.g. "Create invoice" on Dashboard and Invoices). */
  let { title, action }: { title: string; action?: Snippet } = $props();
  $effect(() => {
    pageHeader.title = title; pageHeader.action = action;
    return () => { pageHeader.title = ''; pageHeader.action = undefined; };
  });
</script>

<svelte:head><title>{title} · Amana</title></svelte:head>
