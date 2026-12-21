<script lang="ts">
  import { Benefits, CtaBand, Hero, HowItWorks, ProblemSolution, SiteFooter, SiteHeader } from '$lib/components/features/landing';
</script>

<svelte:head>
  <title>Amana · Get paid across borders. Earn while you work.</title>
  <meta name="description" content="Invoice international clients, get paid in USDC, and earn on your money while the work is in progress." />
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
