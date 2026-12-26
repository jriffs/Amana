<script lang="ts">
  import { Card, Button, toast } from '$lib/components/ui';
  import Check from '@lucide/svelte/icons/check';
  import Copy from '@lucide/svelte/icons/copy';
  import type { SettlementStepId } from './pay.service';
  import { formatMoney } from '$lib/utils/format';

  let {
    amount,
    activeStep,
    canRelease,
    failed = false,
    lastError = null,
    releaseHref,
    statusUrl,
  }: {
    amount: number;
    activeStep: SettlementStepId;
    canRelease: boolean;
    failed?: boolean;
    lastError?: string | null;
    releaseHref: string;
    statusUrl: string;
  } = $props();

  const order: SettlementStepId[] = ['sent', 'attesting', 'forwarding', 'secured'];

  const labels: Record<
    SettlementStepId,
    { title: string; note: string }
  > = {
    sent: {
      title: 'Payment sent',
      note: `${formatMoney(amount)} USDC burned on Base`,
    },
    attesting: {
      title: 'Bridging',
      note: 'Waiting for Circle attestation — often a few minutes',
    },
    forwarding: {
      title: 'Arriving on Stellar',
      note: 'Minting USDC into escrow',
    },
    secured: {
      title: 'Held safely',
      note: 'Funds are in escrow — you can release the milestone',
    },
  };

  function stateFor(id: SettlementStepId): 'done' | 'current' | 'next' | 'error' {
    if (failed && (id === 'attesting' || id === activeStep)) return 'error';
    const ai = order.indexOf(activeStep);
    const i = order.indexOf(id);
    if (i < ai) return 'done';
    if (i === ai) return canRelease && id === 'secured' ? 'done' : 'current';
    return 'next';
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(statusUrl);
      toast.success('Status link copied — come back anytime');
    } catch {
      toast.error('Could not copy link');
    }
  }
</script>

<Card padding="md">
  <h2 class="text-h3">
    {#if failed}
      Settlement needs attention
    {:else if canRelease}
      Payment secured
    {:else}
      Payment in progress
    {/if}
  </h2>
  <p class="lead">
    {#if failed}
      Something went wrong while moving funds to Stellar. You can return later or contact the freelancer with this link.
    {:else if canRelease}
      Your {formatMoney(amount)} USDC is held in escrow. Release the milestone when the work is done.
    {:else}
      We’re moving USDC to Stellar escrow. This can take several minutes. You can close this tab and reopen this link anytime.
    {/if}
  </p>

  <ol>
    {#each order as id}
      {@const st = stateFor(id)}
      {@const L = labels[id]}
      <li aria-current={st === 'current' ? 'step' : undefined}>
        <span class="mark {st}" aria-hidden="true">
          {#if st === 'done'}
            <Check size={16} strokeWidth={2.5} />
          {:else if st === 'current'}
            <span class="dot"></span>
          {:else if st === 'error'}
            !
          {/if}
        </span>
        <span class="text">
          <strong class={st === 'current' ? 'strong' : ''}>{L.title}</strong>
          {#if L.note}<span class="note">{L.note}</span>{/if}
        </span>
      </li>
    {/each}
  </ol>

  {#if failed && lastError}
    <p class="err" role="alert">{lastError}</p>
  {/if}

  <div class="actions">
    <Button variant="secondary" onclick={copyLink}>
      <Copy size={16} strokeWidth={2} />
      Copy status link
    </Button>
    {#if canRelease}
      <Button href={releaseHref}>Release milestone</Button>
    {:else}
      <Button disabled title="Available when funds are secured">Release milestone</Button>
    {/if}
  </div>
</Card>

<style>
  .lead {
    margin: var(--space-2) 0 0;
    font-size: 14px;
    color: var(--text-secondary);
  }
  ol {
    list-style: none;
    margin: var(--space-4) 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .mark {
    display: grid;
    place-items: center;
    flex: none;
    width: 28px;
    height: 28px;
    border-radius: var(--radius-full);
    font-size: 14px;
    font-weight: 600;
  }
  .done {
    background: var(--color-success-50);
    color: var(--color-success-700);
  }
  .current {
    background: var(--color-primary-600);
  }
  .next {
    background: var(--bg-subtle);
  }
  .error {
    background: var(--color-error-50, #fef2f2);
    color: var(--color-error-700, #b91c1c);
  }
  .dot {
    width: 10px;
    height: 10px;
    border-radius: var(--radius-full);
    background: #fff;
    animation: pulse var(--duration-loop, 1.2s) ease-in-out infinite;
  }
  .text {
    display: flex;
    flex-direction: column;
    font-size: 15px;
  }
  strong {
    font-weight: 500;
  }
  strong.strong {
    font-weight: 600;
  }
  .note {
    font-size: 13px;
    color: var(--text-secondary);
  }
  .err {
    margin-top: var(--space-3);
    font-size: 13px;
    color: var(--color-error-700, #b91c1c);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    margin-top: var(--space-5);
  }
  @keyframes pulse {
    50% {
      opacity: 0.6;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .dot {
      animation: none;
    }
  }
</style>