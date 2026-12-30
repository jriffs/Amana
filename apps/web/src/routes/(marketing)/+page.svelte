<script lang="ts">
  import { Benefits, CtaBand, Hero, HowItWorks, ProblemSolution, SiteFooter, SiteHeader } from '$lib/components/features/landing';
</script>

<svelte:head>
  <title>Amana · Escrow for Nigerian freelancers</title>
  <meta name="description" content="Send an invoice, get paid in USDC into escrow, and receive it when the work is done. Built for Nigerian freelancers." />
</svelte:head>

<SiteHeader />
<main>
  <Hero />
  <ProblemSolution />
  <HowItWorks />
  <Benefits />
  <CtaBand />
</main>
<SiteFooter />
