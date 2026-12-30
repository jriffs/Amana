import { and, asc, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { schema } from '../db/client.js';

function iso(d: Date | string | null | undefined): string | undefined {
  if (!d) return undefined;
  return d instanceof Date ? d.toISOString() : new Date(d).toISOString();
}

function num(v: unknown): number | undefined {
  if (v == null) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

/** 10 minutes, so auto-release can be shown in a demo. */
const MIN_REVIEW_HOURS = 10 / 60;

export function mapMilestone(row: typeof schema.milestones.$inferSelect) {
  return {
    id: row.id.toString(),
    invoiceId: row.invoiceId.toString(),
    title: row.title,
    description: row.description ?? undefined,
    deliverableUrls: Array.isArray(row.deliverableUrls) ? row.deliverableUrls : [],
    status: row.status as
      | 'pending'
      | 'submitted'
      | 'accepted'
      | 'rejected'
      | 'auto_released',
    amount: num(row.amount),
    sortOrder: row.sortOrder,
    submittedAt: iso(row.submittedAt),
    reviewedAt: iso(row.reviewedAt),
    reviewNote: row.reviewNote ?? undefined,
    createdAt: iso(row.createdAt) ?? new Date().toISOString(),
    updatedAt: iso(row.updatedAt) ?? new Date().toISOString(),
  };
}

export async function listMilestones(db: Db, invoiceId: string) {
  const rows = await db
    .select()
    .from(schema.milestones)
    .where(eq(schema.milestones.invoiceId, BigInt(invoiceId)))
    .orderBy(asc(schema.milestones.sortOrder), asc(schema.milestones.id));
  return rows.map(mapMilestone);
}

export type MilestoneInput = {
  title: string;
  description?: string;
  amount?: number | string | null;
  sortOrder?: number;
};

/** Replace all milestones for an invoice while status is Created (or first-time seed). */
export async function setMilestones(
  db: Db,
  invoiceId: string,
  items: MilestoneInput[]
) {
  const id = BigInt(invoiceId);
  const [inv] = await db
    .select()
    .from(schema.invoices)
    .where(eq(schema.invoices.id, id))
    .limit(1);
  if (!inv) throw Object.assign(new Error('invoice_not_found'), { status: 404 });
  // Terms are agreed before payment: write once, never after locking or funding.
  if (inv.termsLockedAt || inv.status !== 'Created' || (await listMilestones(db, invoiceId)).length > 0) {
    throw Object.assign(new Error('milestones_locked'), { status: 409 });
  }

  await db.delete(schema.milestones).where(eq(schema.milestones.invoiceId, id));

  if (items.length === 0) return [];

  const inserted = await db
    .insert(schema.milestones)
    .values(
      items.map((m, i) => ({
        invoiceId: id,
        title: m.title.trim().slice(0, 200),
        description: m.description?.trim().slice(0, 2000) || null,
        deliverableUrls: [] as string[],
        status: 'pending',
        amount: m.amount != null && m.amount !== '' ? String(m.amount) : null,
        sortOrder: m.sortOrder ?? i,
        createdAt: new Date(),
        updatedAt: new Date(),
      }))
    )
    .returning();

  return inserted.map(mapMilestone);
}

export async function submitMilestone(
  db: Db,
  milestoneId: string,
  body: { deliverableUrls?: string[]; note?: string }
) {
  const mid = BigInt(milestoneId);
  const [row] = await db
    .select()
    .from(schema.milestones)
    .where(eq(schema.milestones.id, mid))
    .limit(1);
  if (!row) throw Object.assign(new Error('not_found'), { status: 404 });
  if (row.status !== 'pending' && row.status !== 'rejected') {
    throw Object.assign(new Error('invalid_status'), { status: 409 });
  }

  const urls = (body.deliverableUrls ?? [])
    .map((u) => String(u).trim())
    .filter((u) => /^https?:\/\//i.test(u))
    .slice(0, 20);

  const [updated] = await db
    .update(schema.milestones)
    .set({
      status: 'submitted',
      deliverableUrls: urls,
      submittedAt: new Date(),
      reviewedAt: null,
      reviewNote: body.note?.trim().slice(0, 1000) || null,
      updatedAt: new Date(),
    })
    .where(eq(schema.milestones.id, mid))
    .returning();

  return mapMilestone(updated);
}

export async function reviewMilestone(
  db: Db,
  milestoneId: string,
  decision: 'accepted' | 'rejected',
  note?: string
) {
  const mid = BigInt(milestoneId);
  const [row] = await db
    .select()
    .from(schema.milestones)
    .where(eq(schema.milestones.id, mid))
    .limit(1);
  if (!row) throw Object.assign(new Error('not_found'), { status: 404 });
  if (row.status !== 'submitted') {
    throw Object.assign(new Error('invalid_status'), { status: 409 });
  }

  const [updated] = await db
    .update(schema.milestones)
    .set({
      status: decision,
      reviewedAt: new Date(),
      reviewNote: note?.trim().slice(0, 1000) || null,
      updatedAt: new Date(),
    })
    .where(eq(schema.milestones.id, mid))
    .returning();

  // Accept does NOT release on-chain — release stays manual / C6 auto path
  return mapMilestone(updated);
}

export async function patchInvoicePolicy(
  db: Db,
  invoiceId: string,
  policy: {
    autoReleaseEnabled?: boolean;
    autoReleaseMaxUsd?: number | string | null;
    autoReleaseConfidenceMin?: number | string | null;
    reviewWindowHours?: number;
  }
) {
  const id = BigInt(invoiceId);
  const [inv] = await db
    .select()
    .from(schema.invoices)
    .where(eq(schema.invoices.id, id))
    .limit(1);
  if (!inv) throw Object.assign(new Error('invoice_not_found'), { status: 404 });
  if (inv.termsLockedAt || inv.status !== 'Created') {
    throw Object.assign(new Error('invoice_locked'), { status: 409 });
  }

  const [updated] = await db
    .update(schema.invoices)
    .set({
      ...(policy.autoReleaseEnabled != null
        ? { autoReleaseEnabled: policy.autoReleaseEnabled ? 1 : 0 }
        : {}),
      ...(policy.autoReleaseMaxUsd !== undefined
        ? {
            autoReleaseMaxUsd:
              policy.autoReleaseMaxUsd == null ? null : String(policy.autoReleaseMaxUsd),
          }
        : {}),
      ...(policy.autoReleaseConfidenceMin !== undefined
        ? {
            autoReleaseConfidenceMin:
              policy.autoReleaseConfidenceMin == null
                ? null
                : String(policy.autoReleaseConfidenceMin),
          }
        : {}),
      ...(policy.reviewWindowHours != null
        ? { reviewWindowHours: Math.max(MIN_REVIEW_HOURS, Math.min(168, policy.reviewWindowHours)) }
        : {}),
      termsLockedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(schema.invoices.id, id), isNull(schema.invoices.termsLockedAt)))
    .returning();
  if (!updated) throw Object.assign(new Error('invoice_locked'), { status: 409 });

  return {
    id: updated.id.toString(),
    autoReleaseEnabled: updated.autoReleaseEnabled === 1,
    autoReleaseMaxUsd: num(updated.autoReleaseMaxUsd),
    autoReleaseConfidenceMin: num(updated.autoReleaseConfidenceMin) ?? 0.85,
    reviewWindowHours: updated.reviewWindowHours,
  };
}