import { eq, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { schema } from '../db/client.js';
import type { ParsedEvent } from './parse.js';
import { logger } from '../logger.js';

/** Append event row; skip if same tx_hash + type + invoice already stored */
async function appendEvent(
  db: Db,
  opts: {
    invoiceId: bigint | null;
    type: string;
    payload: Record<string, unknown>;
    txHash: string | null;
    ledger: number;
  }
) {
  if (opts.txHash) {
    const existing = await db.execute(sql`
      SELECT id FROM events
      WHERE tx_hash = ${opts.txHash} AND type = ${opts.type}
      LIMIT 1
    `);
    if ((existing as { length?: number }).length || (Array.isArray(existing) && existing.length)) {
      // postgres.js / drizzle execute return shape varies — use select:
    }
  }

  const dup = opts.txHash
    ? await db
        .select({ id: schema.events.id })
        .from(schema.events)
        .where(
          sql`${schema.events.txHash} = ${opts.txHash} AND ${schema.events.type} = ${opts.type}`
        )
        .limit(1)
    : [];

  if (dup.length > 0) return;

  await db.insert(schema.events).values({
    invoiceId: opts.invoiceId ?? null,
    type: opts.type,
    payload: opts.payload,
    txHash: opts.txHash,
    ledger: BigInt(opts.ledger),
  });
}

export async function applyEvent(db: Db, ev: ParsedEvent): Promise<void> {
  switch (ev.kind) {
    case 'inv_crt': {
      await db
        .insert(schema.invoices)
        .values({
          id: ev.invoiceId,
          freelancer: ev.freelancer,
          client: null,
          amount: ev.amount,
          saveBps: ev.saveBps,
          status: 'Created',
          muxedId: ev.muxedId,
          claimHash: ev.claimHash,
          description: null,
          createdAt: ev.createdAt ?? new Date(),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: schema.invoices.id,
          set: {
            freelancer: ev.freelancer,
            amount: ev.amount,
            saveBps: ev.saveBps,
            muxedId: ev.muxedId,
            claimHash: ev.claimHash,
            status: 'Created',
            updatedAt: new Date(),
          },
        });

      await appendEvent(db, {
        invoiceId: ev.invoiceId,
        type: 'inv_crt',
        payload: {
          freelancer: ev.freelancer,
          amount: ev.amount,
          save_bps: ev.saveBps,
          muxed_id: ev.muxedId.toString(),
        },
        txHash: ev.txHash,
        ledger: ev.ledger,
      });
      logger.info({ invoiceId: ev.invoiceId.toString() }, 'indexed inv_crt');
      break;
    }

    case 'inv_fnd': {
      await db
        .update(schema.invoices)
        .set({
          status: 'Funded',
          fundedAt: ev.fundedAt,
          updatedAt: new Date(),
        })
        .where(eq(schema.invoices.id, ev.invoiceId));

      // If row missing (out-of-order), upsert a minimal Funded row
      await db
        .insert(schema.invoices)
        .values({
          id: ev.invoiceId,
          freelancer: 'unknown',
          amount: ev.amount,
          saveBps: 0,
          status: 'Funded',
          muxedId: ev.muxedId,
          fundedAt: ev.fundedAt,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: schema.invoices.id,
          set: {
            status: 'Funded',
            fundedAt: ev.fundedAt,
            updatedAt: new Date(),
          },
        });

      await appendEvent(db, {
        invoiceId: ev.invoiceId,
        type: 'inv_fnd',
        payload: {
          amount: ev.amount,
          muxed_id: ev.muxedId.toString(),
          funded_at: ev.fundedAt.toISOString(),
        },
        txHash: ev.txHash,
        ledger: ev.ledger,
      });
      logger.info({ invoiceId: ev.invoiceId.toString() }, 'indexed inv_fnd');
      break;
    }

    case 'inv_rel': {
      await db
        .insert(schema.invoices)
        .values({
          id: ev.invoiceId,
          freelancer: ev.freelancer,
          amount: '0',
          saveBps: 0,
          status: 'Released',
          muxedId: ev.invoiceId, // fallback; real muxed set on create
          releasedAt: ev.releasedAt,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: schema.invoices.id,
          set: {
            status: 'Released',
            releasedAt: ev.releasedAt,
            updatedAt: new Date(),
          },
        });

      // Credit savings if any
      const savingsNum = Number(ev.savingsAmount);
      if (savingsNum > 0) {
        await db
          .insert(schema.savingsBalances)
          .values({
            freelancer: ev.freelancer,
            principal: ev.savingsAmount,
            lastUpdated: ev.releasedAt,
          })
          .onConflictDoUpdate({
            target: schema.savingsBalances.freelancer,
            set: {
              principal: sql`${schema.savingsBalances.principal} + ${ev.savingsAmount}::numeric`,
              lastUpdated: ev.releasedAt,
            },
          });

        await db.insert(schema.savingsMovements).values({
          freelancer: ev.freelancer,
          kind: 'autosave',
          amount: ev.savingsAmount,
          invoiceId: ev.invoiceId,
          createdAt: ev.releasedAt,
        });
      }

      await appendEvent(db, {
        invoiceId: ev.invoiceId,
        type: 'inv_rel',
        payload: {
          freelancer: ev.freelancer,
          liquid: ev.liquidAmount,
          savings: ev.savingsAmount,
          released_at: ev.releasedAt.toISOString(),
        },
        txHash: ev.txHash,
        ledger: ev.ledger,
      });
      logger.info({ invoiceId: ev.invoiceId.toString() }, 'indexed inv_rel');
      break;
    }

    case 'inv_cnl': {
      await db
        .update(schema.invoices)
        .set({
          status: 'Cancelled',
          cancelledAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(schema.invoices.id, ev.invoiceId));

      await appendEvent(db, {
        invoiceId: ev.invoiceId,
        type: 'inv_cnl',
        payload: { cancelled_by: ev.cancelledBy },
        txHash: ev.txHash,
        ledger: ev.ledger,
      });
      logger.info({ invoiceId: ev.invoiceId.toString() }, 'indexed inv_cnl');
      break;
    }

    case 'sav_wth': {
      await db
        .insert(schema.savingsBalances)
        .values({
          freelancer: ev.freelancer,
          principal: ev.remainingPrincipal,
          lastUpdated: new Date(),
        })
        .onConflictDoUpdate({
          target: schema.savingsBalances.freelancer,
          set: {
            principal: ev.remainingPrincipal,
            lastUpdated: new Date(),
          },
        });

      await db.insert(schema.savingsMovements).values({
        freelancer: ev.freelancer,
        kind: 'withdrawal',
        amount: `-${ev.amount}`, // display as outflow
        invoiceId: null,
        createdAt: new Date(),
      });

      await appendEvent(db, {
        invoiceId: null,
        type: 'sav_wth',
        payload: {
          freelancer: ev.freelancer,
          amount: ev.amount,
          remaining: ev.remainingPrincipal,
        },
        txHash: ev.txHash,
        ledger: ev.ledger,
      });
      logger.info({ freelancer: ev.freelancer }, 'indexed sav_wth');
      break;
    }

    case 'yld_act': {
      await appendEvent(db, {
        invoiceId: ev.invoiceId,
        type: 'yld_act',
        payload: {
          action: ev.action,
          amount: ev.amount,
          shares: ev.shares,
        },
        txHash: ev.txHash,
        ledger: ev.ledger,
      });
      logger.debug({ invoiceId: ev.invoiceId.toString(), action: ev.action }, 'indexed yld_act');
      break;
    }
  }
}