<script lang="ts">
  import { page } from '$app/state';
  import { dev } from '$app/environment';
  import { Button, Illustration, toast } from '$lib/components/ui';
  import { OnboardingStep, StatusRing, SuccessMark, ProcessingSteps, PasskeyFlow, createPasskeyAdapter, createMockAdapter } from '$lib/components/features/onboarding';
  import type { PasskeyMode } from '$lib/components/features/onboarding';
  import { routes } from '$lib/config/navigation';
  import FingerprintPattern from '@lucide/svelte/icons/fingerprint-pattern';
  import Info from '@lucide/svelte/icons/info';

  // TODO(support): confirm the real support contact; it is only used on the connection-error step.
  const SUPPORT_HREF = 'mailto:support@amana.app';

  // Dev only: /welcome?simulate=cancel | network | unsupported previews the failure steps.
  const simulate = page.url.searchParams.get('simulate');
  const flow = new PasskeyFlow(createPasskeyAdapter(simulate));
  const signin = $derived(flow.mode === 'signin');

  const copy = $derived({
    waiting: signin ? 'Follow the prompt on your device to sign in.' : 'Follow the prompt on your device to create your account.',
    steps: ['Confirm on this device', signin ? 'Sign you in' : 'Create your account', 'Ready'],
    successTitle: signin ? 'Welcome back' : 'You’re ready',
    successBody: signin ? 'Your dashboard is waiting.' : 'Create your first invoice to get paid.',
    cancelledTitle: signin ? 'Sign-in was cancelled' : 'Passkey setup was cancelled',
    cancelledBody: signin ? 'You’re not signed in. Try again when you’re ready.' : 'Nothing was created. Try again when you’re ready.',
    errorBody: signin ? 'Check your connection and try again. You’re not signed in.' : 'Check your connection and try again. Nothing was created.'
  });

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${location.origin}${routes.welcome}`);
      toast.success('Link copied');
    } catch {
      toast.error('We couldn’t copy the link. Select it from your browser’s address bar instead.');
    }
  }
  const start = (mode: PasskeyMode) => () => flow.start(mode);
</script>

<svelte:head><title>Welcome · Amana</title></svelte:head>

<div class="screen">
  {#if flow.step === 'idle'}
    <OnboardingStep title="No passwords. No seed phrase." description="Just your fingerprint or face." focusHeading={false}>
      {#snippet art()}<Illustration name="onboarding-hero" />{/snippet}
      {#snippet actions()}
        <Button size="lg" fullWidth iconLeft={FingerprintPattern} onclick={start('create')}>Create account with Passkey</Button>
        <Button size="lg" fullWidth variant="secondary" onclick={start('signin')}>Sign in with Passkey</Button>
      {/snippet}
    </OnboardingStep>

  {:else if flow.step === 'waiting'}
    <OnboardingStep title="Waiting for your fingerprint or face" description={copy.waiting}>
      {#snippet art()}<StatusRing><FingerprintPattern size={40} strokeWidth={1.5} /></StatusRing>{/snippet}
      <p class="prompt">Your device’s own prompt appears here. Amana never sees your fingerprint or face.</p>
      <ProcessingSteps steps={copy.steps} current={0} />
      <span class="sr-only" role="status">Waiting for your device</span>
      {#snippet actions()}<Button size="lg" fullWidth variant="ghost" onclick={() => flow.cancel()}>Cancel</Button>{/snippet}
    </OnboardingStep>

  {:else if flow.step === 'success'}
    <OnboardingStep title={copy.successTitle} description={copy.successBody} staggerText>
      {#snippet art()}<StatusRing><SuccessMark /></StatusRing>{/snippet}
      {#if flow.device}<span class="device">Signed in with {flow.device}</span>{/if}
      {#snippet actions()}<Button size="lg" fullWidth href={routes.dashboard}>Go to dashboard</Button>{/snippet}
    </OnboardingStep>

  {:else if flow.step === 'cancelled'}
    <OnboardingStep title={copy.cancelledTitle} description={copy.cancelledBody}>
      {#snippet art()}<StatusRing tone="info"><Info size={40} strokeWidth={1.5} /></StatusRing>{/snippet}
      {#snippet actions()}
        <Button size="lg" fullWidth iconLeft={FingerprintPattern} onclick={() => flow.retry()}>Try again</Button>
        <Button size="lg" fullWidth variant="ghost" onclick={() => flow.reset()}>Back</Button>
      {/snippet}
    </OnboardingStep>

  {:else if flow.step === 'unsupported'}
    <OnboardingStep title="This device can’t create a Passkey" description="Amana needs a fingerprint, face or screen lock to keep your account safe.">
      {#snippet art()}<StatusRing tone="warning"><Info size={40} strokeWidth={1.5} /></StatusRing>{/snippet}
      <p class="notice"><Info size={16} strokeWidth={2} aria-hidden="true" /><span>Try a newer phone or computer, or update your browser. You can sign in on that device with the same link.</span></p>
      {#snippet actions()}
        <Button size="lg" fullWidth variant="secondary" onclick={copyLink}>Copy link for another device</Button>
        <Button size="lg" fullWidth variant="ghost" onclick={() => flow.reset()}>Back</Button>
      {/snippet}
    </OnboardingStep>

  {:else}
    <OnboardingStep title="We couldn’t connect" description={copy.errorBody}>
      {#snippet art()}<Illustration name="error" />{/snippet}
      {#if flow.lastError}
        <p class="prompt" role="status">{flow.lastError}</p>
      {/if}
      {#snippet actions()}
        <Button size="lg" fullWidth onclick={() => flow.retry()}>Retry</Button>
        <Button size="lg" fullWidth variant="ghost" href={SUPPORT_HREF}>Contact support</Button>
      {/snippet}
    </OnboardingStep>
  {/if}
</div>

<style>
  .screen { min-height: 100dvh; box-sizing: border-box; display: grid; place-items: center; background: var(--bg-page);
    padding: calc(24px + env(safe-area-inset-top, 0px)) 24px calc(24px + env(safe-area-inset-bottom, 0px)); }
  .prompt { width: 100%; box-sizing: border-box; margin: 0; padding: 16px; text-align: left; font-size: 14px; line-height: 1.45; color: var(--text-secondary);
    background: var(--bg-surface); border: 1.5px dashed var(--border); border-radius: var(--radius-card); }
  .device { font-size: 13px; font-weight: 500; color: var(--text-secondary); }
  .notice { display: flex; gap: 10px; align-items: flex-start; width: 100%; box-sizing: border-box; margin: 0; padding: 12px 14px; text-align: left; font-size: 14px; line-height: 1.45;
    background: var(--color-warning-50); color: var(--color-warning-700); border-radius: var(--radius-btn); }
  .notice :global(svg) { flex: none; margin-top: 2px; }
</style>
