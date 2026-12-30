/**
 * C6 — Auto-release worker
 *
 * The contract releases the whole invoice at once, so release_with_secret is only
 * called when EVERY milestone has been accepted by the client, or delivered, left
 * unanswered for the review window and passed the guardrails. Gemini never sees the claim secret.
 */
import { and, eq } from 'drizzle-orm';
import { config } from '../config.js';
import { getDb, schema, type Db } from '../db/client.js';
import { logger } from '../logger.js';
import { runReleaseAssist } from '../ai/releaseAssist.js';
import { isGeminiConfigured } from '../ai/gemini.js';
import {
  getDecryptedClaimSecret,
  markClaimSecretUsed,
  isClaimSecretCryptoConfigured,
} from '../api/claimSecrets.js';
import { callReleaseWithSecret } from '../stellar/releaseWithSecret.js';

const defaultDeps = {
  assist: runReleaseAssist,
  release: callReleaseWithSecret,
  getSecret: getDecryptedClaimSecret,
  markUsed: markClaimSecretUsed,
};
export type Deps = typeof defaultDeps;

type Invoice = typeof schema.invoices.$inferSelect;
type Milestone = typeof schema.milestones.$inferSelect;

let running = false;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Terminal outcomes — do not re-attempt the same milestone */
const TERMINAL_GUARDRAILS = new Set([
  'released',
  'deferred_to_client',
  'failed_guardrail',
]);

type GuardrailFail = {
  ok: false;
  code: string;
  detail?: string;
};

type GuardrailPass = { ok: true };

function parseAmount(v: unknown): number {
  const n = Number(String(v ?? '').trim());
  return Number.isFinite(n) ? n : NaN;
}

/**
 * Deterministic guardrails (roadmap C6). Model output is only one input.
 * Never put the claim secret here.
 */
function evaluateGuardrails(params: {
  invoiceStatus: string;
  milestoneStatus: string;
  recommendation: string | null | undefined;
  confidence: number | null | undefined;
  confidenceMin: number;
  amountUsd: number;
  maxUsd: number | null;
  hasUnusedSecret: boolean;
}): GuardrailPass | GuardrailFail {
  const {
    invoiceStatus,
    milestoneStatus,
    recommendation,
    confidence,
    confidenceMin,
    amountUsd,
    maxUsd,
    hasUnusedSecret,
  } = params;

  if (invoiceStatus !== 'Funded') {
    return { ok: false, code: 'status_not_funded', detail: invoiceStatus };
  }
  if (milestoneStatus !== 'submitted') {
    return {
      ok: false,
      code: 'milestone_not_submitted',
      detail: milestoneStatus,
    };
  }
  // v1: do not auto-chain on partial
  if (recommendation !== 'release') {
    return {
      ok: false,
      code: 'recommendation_not_release',
      detail: String(recommendation ?? 'null'),
    };
  }
  const conf = confidence ?? 0;
  if (!(conf >= confidenceMin)) {
    return {
      ok: false,
      code: 'confidence_below_min',
      detail: `${conf} < ${confidenceMin}`,
    };
  }
  if (maxUsd != null && Number.isFinite(maxUsd) && amountUsd > maxUsd) {
    return {
      ok: false,
      code: 'amount_above_cap',
      detail: `${amountUsd} > ${maxUsd}`,
    };
  }
  if (!hasUnusedSecret) {
    return { ok: false, code: 'no_unused_secret' };
  }
  return { ok: true };
}

/** The worker's verdict on the current delivery of a milestone, if it has one. */
async function verdictFor(db: Db, m: Milestone): Promise<'passed' | 'stopped' | 'none'> {
  const runs = await db
    .select({ result: schema.aiReleaseRuns.guardrailResult, createdAt: schema.aiReleaseRuns.createdAt })
    .from(schema.aiReleaseRuns)
    .where(eq(schema.aiReleaseRuns.milestoneId, m.id));
  // A resubmitted delivery is judged again.
  const current = runs.filter((x) => m.submittedAt && x.createdAt >= m.submittedAt);
  if (current.some((x) => x.result && TERMINAL_GUARDRAILS.has(x.result))) return 'stopped';
  return current.some((x) => x.result === 'passed') ? 'passed' : 'none';
}

async function setRun(db: Db, runId: bigint, guardrailResult: string, error: string | null) {
  await db
    .update(schema.aiReleaseRuns)
    .set({ guardrailResult, error: error?.slice(0, 500) ?? null })
    .where(eq(schema.aiReleaseRuns.id, runId));
}

async function processInvoice(db: Db, invoice: Invoice, deps: Deps): Promise<boolean> {
  const invoiceId = invoice.id.toString();
  const milestones = await db
    .select()
    .from(schema.milestones)
    .where(eq(schema.milestones.invoiceId, invoice.id))
    .orderBy(schema.milestones.sortOrder, schema.milestones.id);

  // Anything undelivered, rejected or still inside its window blocks the whole release.
  const windowMs = invoice.reviewWindowHours * 3_600_000;
  const ready = (m: Milestone) =>
    m.status === 'accepted' ||
    (m.status === 'submitted' && m.submittedAt != null && m.submittedAt.getTime() + windowMs < Date.now());
  const submitted = milestones.filter((m) => m.status === 'submitted');
  if (submitted.length === 0 || !milestones.every(ready)) return false;

  const unjudged: Milestone[] = [];
  for (const m of submitted) {
    const verdict = await verdictFor(db, m);
    if (verdict === 'stopped') return false; // the client decides from here
    if (verdict === 'none') unjudged.push(m);
  }

  const secretMeta = await db
    .select({ usedAt: schema.claimSecrets.usedAt })
    .from(schema.claimSecrets)
    .where(eq(schema.claimSecrets.invoiceId, invoice.id))
    .limit(1);
  if (!secretMeta[0] || secretMeta[0].usedAt) {
    await db.insert(schema.aiReleaseRuns).values({
      invoiceId: invoice.id,
      milestoneId: submitted[0]!.id,
      promptVersion: 'worker-precheck',
      inputSnapshot: { reason: 'no_unused_secret', invoiceId },
      recommendation: null,
      guardrailResult: 'deferred_to_client',
      error: 'no_unused_secret',
      createdAt: new Date(),
    });
    logger.info({ invoiceId }, 'auto-release deferred: no unused secret');
    return false;
  }

  const confidenceMin = Number(invoice.autoReleaseConfidenceMin ?? 0.85);
  const maxUsd = invoice.autoReleaseMaxUsd != null ? parseAmount(invoice.autoReleaseMaxUsd) : null;

  // One model call per invoice per tick, to stay inside rate limits.
  let lastRunId: bigint | null = null;
  const next = unjudged[0];
  if (next) {
    const milestoneId = next.id.toString();
    let assist: Awaited<ReturnType<Deps['assist']>>;
    try {
      assist = await deps.assist(db, { invoiceId, milestoneId });
    } catch (e: any) {
      logger.warn({ err: String(e?.message || e), invoiceId, milestoneId }, 'auto-release assist failed');
      return false;
    }
    lastRunId = BigInt(assist.runId);
    const gate = evaluateGuardrails({
      invoiceStatus: invoice.status,
      milestoneStatus: next.status,
      recommendation: assist.recommendation,
      confidence: assist.confidence,
      confidenceMin: Number.isFinite(confidenceMin) ? confidenceMin : 0.85,
      amountUsd: parseAmount(invoice.amount),
      maxUsd: maxUsd != null && Number.isFinite(maxUsd) ? maxUsd : null,
      hasUnusedSecret: true, // checked above; re-verified at decrypt
    });
    if (!gate.ok) {
      await setRun(db, lastRunId, 'deferred_to_client', `${gate.code}${gate.detail ? `: ${gate.detail}` : ''}`);
      logger.info({ invoiceId, milestoneId, code: gate.code }, 'auto-release deferred (guardrail)');
      return false;
    }
    await setRun(db, lastRunId, 'passed', null);
    if (unjudged.length > 1) return false;
  }

  // Everything has passed. The client may have acted while the model was thinking.
  const latest = await db.select().from(schema.milestones).where(eq(schema.milestones.invoiceId, invoice.id));
  const unchanged = latest.every((m) =>
    milestones.some((o) => o.id === m.id && (o.status === m.status || m.status === 'accepted'))
  );
  if (!unchanged) return false;

  // The run that records the outcome: this tick's, or the latest pass on a retry.
  if (lastRunId == null) {
    const rows = await db.select().from(schema.aiReleaseRuns).where(eq(schema.aiReleaseRuns.invoiceId, invoice.id));
    lastRunId = rows.filter((x) => x.guardrailResult === 'passed').map((x) => x.id).sort((a, b) => (a < b ? 1 : -1))[0]!;
  }

  let txHash: string;
  try {
    const secretHex = await deps.getSecret(db, invoiceId);
    if (!secretHex) {
      await setRun(db, lastRunId, 'deferred_to_client', 'no_unused_secret_at_release');
      return false;
    }
    txHash = await deps.release(invoice.id, secretHex);
  } catch (e: any) {
    // Passed verdicts are kept, so a transient failure retries without calling the model.
    const msg = String(e?.message || e);
    logger.warn({ invoiceId, err: msg }, 'auto-release chain call failed');
    if (/ClaimSecretUsed|#8|ClaimSecretMismatch|#9|AlreadyReleased|#14/i.test(msg)) {
      await setRun(db, lastRunId, 'failed_guardrail', msg);
      try {
        await deps.markUsed(db, invoiceId);
      } catch {
        /* ignore */
      }
    }
    return false;
  }

  await deps.markUsed(db, invoiceId);
  const now = new Date();
  await db
    .update(schema.milestones)
    .set({ status: 'auto_released', reviewedAt: now, reviewNote: 'auto_released_by_policy', updatedAt: now })
    .where(and(eq(schema.milestones.invoiceId, invoice.id), eq(schema.milestones.status, 'submitted')));
  // Indexer will also set invoice Released; optimistic update helps UI
  await db
    .update(schema.invoices)
    .set({ status: 'Released', releasedAt: now, updatedAt: now })
    .where(eq(schema.invoices.id, invoice.id));
  await db
    .update(schema.aiReleaseRuns)
    .set({ guardrailResult: 'released', txHash, error: null })
    .where(eq(schema.aiReleaseRuns.id, lastRunId));
  logger.info({ invoiceId, txHash }, 'auto-release success');
  return true;
}

/** One worker tick — safe to call from cron or admin endpoint */
export async function autoReleaseOnce(deps: Deps = defaultDeps): Promise<{ processed: number }> {
  if (deps === defaultDeps && !isGeminiConfigured()) {
    logger.warn('auto-release: Gemini not configured — skip tick');
    return { processed: 0 };
  }
  if (!config.DATABASE_URL) return { processed: 0 };
  if (!config.RELAYER_SECRET_KEY) {
    logger.warn('auto-release: RELAYER_SECRET_KEY missing');
    return { processed: 0 };
  }
  if (!isClaimSecretCryptoConfigured()) {
    logger.warn('auto-release: CLAIM_SECRET_ENCRYPTION_KEY missing');
    return { processed: 0 };
  }

  const db = getDb();
  const candidates = await db
    .select()
    .from(schema.invoices)
    .where(and(eq(schema.invoices.status, 'Funded'), eq(schema.invoices.autoReleaseEnabled, 1)));
  let processed = 0;

  for (const invoice of candidates) {
    try {
      if (await processInvoice(db, invoice, deps)) processed += 1;
    } catch (err: any) {
      logger.error(
        { err: String(err?.message || err), invoiceId: invoice.id.toString() },
        'auto-release processInvoice error'
      );
    }
  }

  return { processed };
}

export function startAutoReleaseWorker() {
  if (running) return;
  running = true;
  const ms = config.AUTO_RELEASE_POLL_MS ?? 60_000;
  logger.info({ ms }, 'Starting auto-release worker (C6)');

  const loop = async () => {
    if (!running) return;
    try {
      await autoReleaseOnce();
    } catch (err) {
      logger.error({ err }, 'auto-release loop error');
    } finally {
      if (running) timer = setTimeout(loop, ms);
    }
  };
  void loop();
}

export function stopAutoReleaseWorker() {
  running = false;
  if (timer) clearTimeout(timer);
  timer = null;
}