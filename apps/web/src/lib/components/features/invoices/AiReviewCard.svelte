<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, toast } from '$lib/components/ui';
  import { indexer } from '$lib/indexer/client';
  import type { Invoice, Milestone } from '$lib/types';
  import { useClock } from '$lib/utils/clock.svelte';
  import { formatDateTime } from '$lib/utils/format';

  /** Auto-release timeline and latest AI review. Asking for a review here never moves money. */
  type Props = { invoiceId: string; canAsk: boolean; milestones: Milestone[]; onreleased?: () => void };
  let { invoiceId, canAsk, milestones, onreleased }: Props = $props();

  type Run = NonNullable<Awaited<ReturnType<typeof indexer.latestAiAssist>>['latest']> & { milestoneId?: string | null };
  let run = $state<Run | null>(null);
  let busy = $state(false);

  const HEADLINE: Record<string, string> = {
    release: 'Suggests releasing', partial: 'Suggests the work is partly done', hold: 'Suggests holding'
  };
  const WHY: Record<string, string> = {
    recommendation_not_release: 'the review didn’t recommend a full release',
    confidence_below_min: 'the review wasn’t confident enough',
    amount_above_cap: 'the amount is above the auto-release limit',
    no_unused_secret: 'Amana has no unused claim secret for this invoice',
    status_not_funded: 'the invoice isn’t funded',
    milestone_not_submitted: 'the milestone is no longer awaiting review'
  };
  const deferred = $derived(run?.guardrailResult === 'deferred_to_client');
  const why = $derived(WHY[run?.guardrailDetail?.split(':')[0] ?? ''] ?? 'a safety check didn’t pass');

  let policy = $state<Invoice | null>(null);
  const clock = useClock();

  // The first delivery still awaiting review, otherwise the most recent delivery.
  const target = $derived.by(() => {
    const sent = milestones
      .filter((m) => m.submittedAt)
      .sort((a, b) => a.submittedAt!.localeCompare(b.submittedAt!));
    return sent.find((m) => m.status === 'submitted') ?? sent.at(-1);
  });
  const windowMs = $derived((policy?.reviewWindowHours ?? 24) * 3_600_000);
  const due = $derived(target?.submittedAt ? Date.parse(target.submittedAt) + windowMs : 0);
  const left = $derived(Math.max(0, due - clock.now));
  const elapsed = $derived(Math.min(1, Math.max(0, 1 - left / windowMs)));
  const own = $derived(run && target && run.milestoneId === target.id ? run : null);
  const needed = $derived(Math.round((policy?.autoReleaseConfidenceMin ?? 0.85) * 100));
  const autoOn = $derived(!!policy?.autoReleaseEnabled);
  const outcome = $derived(
    target?.status === 'auto_released' ? 'Released automatically'
    : target?.status === 'accepted' ? 'The client accepted, so this milestone won’t auto-release'
    : target?.status === 'rejected' ? 'The client asked for changes, so auto-release is stopped'
    : own?.guardrailResult === 'passed' ? 'This milestone passed. Release waits for every milestone'
    : autoOn && milestones.some((m) => m.status === 'pending' || m.status === 'rejected') ? 'Waiting for every milestone to be delivered'
    : own?.guardrailResult === 'deferred_to_client' ? `Left to the client: ${why}`
    : own?.guardrailResult === 'failed_guardrail' || own?.guardrailResult === 'error'
      ? 'The automatic check failed. The client can release manually'
    : ''
  );

  const windowLabel = $derived(
    windowMs < 3_600_000 ? `${Math.round(windowMs / 60_000)} min` : `${Math.round(windowMs / 3_600_000)} h`
  );
  const shown = $derived(run?.recommendation ? run : null);
  const pct = $derived(Math.round((shown?.confidence ?? 0) * 100));
  const broken = $derived(
    target?.status === 'submitted' && (own?.guardrailResult === 'error' || own?.guardrailResult === 'failed_guardrail')
  );
  const VERDICT: Record<string, string> = {
    release: 'Approved for release', partial: 'Partly done', hold: 'Not approved'
  };
  const steps = $derived.by(() => {
    if (!target?.submittedAt) return [];
    const waiting = target.status === 'submitted' && left > 0;
    const list = [{ name: 'Delivered', sub: formatDateTime(target.submittedAt), done: true }];
    if (!autoOn) return list;
    return [
      ...list,
      { name: `Review window (${windowLabel})`, sub: waiting ? `${duration(left)} left` : `Ended ${formatDateTime(new Date(due).toISOString())}`, done: !waiting },
      { name: 'AI decision', sub: broken ? 'Check failed' : own?.recommendation ? VERDICT[own.recommendation] : waiting ? 'After the window' : 'Due now', done: !!own?.recommendation },
      { name: 'Release', sub: target.status === 'auto_released' ? 'By policy' : own?.guardrailResult === 'deferred_to_client' ? 'Left to the client' : 'Needs every milestone', done: target.status === 'auto_released' }
    ];
  });

  function duration(ms: number) {
    const mins = Math.ceil(ms / 60_000);
    const h = Math.floor(mins / 60);
    return h ? `${h} h ${mins % 60} min` : `${mins} min`;
  }

  async function load() {
    try { run = (await indexer.latestAiAssist(invoiceId)).latest; } catch { /* keep the last result */ }
    try { policy = (await indexer.invoice(invoiceId)).invoice; } catch { /* keep the last result */ }
  }

  // Refresh while an automatic decision is still possible.
  async function poll() {
    if (document.hidden || !policy?.autoReleaseEnabled || target?.status !== 'submitted') return;
    await load();
    if (run?.guardrailResult === 'released') onreleased?.();
  }
  async function ask() {
    busy = true;
    try {
      await indexer.releaseAssist(invoiceId);
      await load();
    } catch {
      toast.error('The AI review isn’t available right now. You can still release manually.');
    } finally { busy = false; }
  }
  onMount(() => {
    void load();
    const timer = setInterval(poll, 10_000);
    return () => clearInterval(timer);
  });
</script>

{#if broken}
  <div class="alert" role="status">
    <span class="mark" aria-hidden="true">!</span>
    <div>
      <b>The AI check didn’t finish</b>
      <p>The payment is still in escrow. {own?.guardrailResult === 'error' ? 'The check will be tried again, and the' : 'The'} client can release it manually.</p>
    </div>
  </div>
{/if}

{#if run || canAsk || target}
  <section class="panel" aria-label="AI review">
    <div class="head">
      <h3>AI review</h3>
      {#if policy}<span class="pill">{autoOn ? `Auto-release on · ${windowLabel} window` : 'Auto-release off'}</span>{/if}
    </div>

    <div class="verdict">
      <svg width="132" height="132" viewBox="0 0 148 148" role="img" aria-label={shown ? `Confidence ${pct} percent, ${needed} percent needed` : 'No confidence score yet'}>
        <circle cx="74" cy="74" r="62" class="track" />
        {#if shown}<circle cx="74" cy="74" r="62" class="arc" class:low={pct < needed} stroke-dasharray="{(pct / 100) * 389.6} 389.6" transform="rotate(-90 74 74)" />{/if}
        <text x="74" y="78" class="score">{shown ? `${pct}%` : '–'}</text>
        <text x="74" y="100" class="need">needs {needed}%</text>
      </svg>
      <div class="words">
        <strong>{shown ? VERDICT[shown.recommendation!] ?? shown.recommendation : 'No decision yet'}</strong>
        {#if shown?.guardrailResult === 'pending'}<span class="sub">Advice only. No money has moved.</span>{/if}
        {#if outcome && !broken}<span role="status">{outcome}</span>{/if}
        {#if deferred && !own}<span role="status">Not released automatically: {why}.</span>{/if}
      </div>
    </div>

    {#if shown?.reasons.length}<ul>{#each shown.reasons as reason}<li>{reason}</li>{/each}</ul>{/if}
    {#if shown?.risks.length}<div><span class="sub">Risks</span><ul>{#each shown.risks as risk}<li>{risk}</li>{/each}</ul></div>{/if}

    {#if steps.length}
      <ol>
        {#each steps as step}
          <li class:done={step.done}><b>{step.name}</b><span class="sub">{step.sub}</span></li>
        {/each}
      </ol>
      {#if autoOn && target?.status === 'submitted' && left > 0}<progress max="1" value={elapsed} aria-label="Review window elapsed"></progress>{/if}
    {/if}
    {#if autoOn && policy?.autoReleaseMaxUsd && policy.amount > policy.autoReleaseMaxUsd}
      <p>This invoice is above the {policy.autoReleaseMaxUsd} USDC auto-release limit, so the client will decide.</p>
    {/if}

    <div class="foot">
      <span class="sub">The AI reads text only. Check images, designs and private pages yourself.</span>
      {#if canAsk}<Button size="sm" variant="secondary" loading={busy} onclick={ask}>{run ? 'Review again' : 'Ask for AI review'}</Button>{/if}
    </div>
  </section>
{/if}

<style>
  .panel { display: flex; flex-direction: column; gap: var(--space-5); padding: var(--space-6); color: var(--color-surface); background: var(--color-primary-900); border-radius: var(--radius-modal); overflow-wrap: anywhere; }
  .head, .foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--space-3); }
  h3, p { margin: 0; }
  .pill { padding: 6px 12px; font-size: 13px; font-weight: 600; background: var(--color-primary-700); border-radius: var(--radius-full); }
  .verdict { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-5); }
  .track, .arc { fill: none; stroke-width: 14; }
  .track { stroke: var(--color-primary-700); }
  .arc { stroke: var(--color-yield-500); stroke-linecap: round; }
  .arc.low { stroke: var(--color-warning-500); }
  text { text-anchor: middle; fill: var(--color-surface); }
  .score { font-size: 34px; font-weight: 700; }
  .need { font-size: 13px; }
  .words { display: flex; flex: 1; min-width: 180px; flex-direction: column; gap: var(--space-2); font-size: 14px; }
  .words strong { font-size: 28px; line-height: 1.15; }
  .sub { font-size: 13px; color: var(--color-primary-50); }
  ul { margin: 0; padding-left: 18px; font-size: 14px; }
  ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: var(--space-3); }
  ol li { display: flex; flex-direction: column; gap: 4px; padding-top: 10px; font-size: 14px; border-top: 6px solid var(--color-primary-700); }
  ol li.done { border-top-color: var(--color-yield-500); }
  progress { width: 100%; height: 8px; }
  .alert { display: flex; gap: var(--space-4); align-items: center; padding: var(--space-4) var(--space-5); font-size: 14px; background: var(--color-warning-50); border-radius: var(--radius-card); }
  .mark { display: grid; place-items: center; flex: none; width: 40px; height: 40px; font-size: 22px; font-weight: 700; color: var(--color-surface); background: var(--color-warning-700); border-radius: var(--radius-full); }
</style>
