import { rpc } from '@stellar/stellar-sdk';
import { eq } from 'drizzle-orm';
import { config } from '../config.js';
import { getDb, schema } from '../db/client.js';
import { logger } from '../logger.js';
import { applyEvent } from './handlers.js';
import { parseRpcEvent } from './parse.js';

const INDEXER_KEY = 'soroban_events';
const POLL_MS = Number(process.env.INDEXER_POLL_MS ?? 4000);
const PAGE_LIMIT = 200;

/** How far back to start if no cursor (testnet ledgers move fast — keep modest) */
const LOOKBACK_LEDGERS = Number(process.env.INDEXER_LOOKBACK_LEDGERS ?? 10_000);

let running = false;
let timer: ReturnType<typeof setTimeout> | null = null;

async function getServer() {
    return new rpc.Server(config.STELLAR_RPC_URL, { allowHttp: true });
}

async function getCursor(db: ReturnType<typeof getDb>): Promise<number | null> {
    const rows = await db
        .select()
        .from(schema.indexerState)
        .where(eq(schema.indexerState.key, INDEXER_KEY))
        .limit(1);
    if (!rows[0]?.lastLedger) return null;
    return Number(rows[0].lastLedger);
}

async function setCursor(db: ReturnType<typeof getDb>, ledger: number) {
    await db
        .insert(schema.indexerState)
        .values({
            key: INDEXER_KEY,
            lastLedger: BigInt(ledger),
            updatedAt: new Date(),
        })
        .onConflictDoUpdate({
            target: schema.indexerState.key,
            set: {
                lastLedger: BigInt(ledger),
                updatedAt: new Date(),
            },
        });
}

async function latestLedger(server: rpc.Server): Promise<number> {
    const info = await server.getLatestLedger();
    return info.sequence;
}

/**
 * One poll cycle: fetch events from (cursor+1) → now, apply, advance cursor.
 */
export async function pollOnce(): Promise<void> {
    if (!config.DATABASE_URL) {
        logger.warn('Indexer skipped: DATABASE_URL not set');
        return;
    }

    const db = getDb();
    const server = await getServer();
    const tip = await latestLedger(server);

    let start = await getCursor(db);
    if (start == null) {
        start = Math.max(1, tip - LOOKBACK_LEDGERS);
        logger.info({ start, tip }, 'Indexer cold start');
    } else {
        start = start + 1; // exclusive of last processed
    }

    if (start > tip) {
        return; // nothing new
    }

    // Topic filters: match first topic symbol for each event type
    // RPC filter: topics is array of arrays (OR of AND paths)
    const topicFilters = [
        ['inv_crt'],
        ['inv_fnd'],
        ['inv_rel'],
        ['inv_cnl'],
        ['sav_wth'],
        ['yld_act'],
    ];

    let cursor: string | undefined;
    let maxLedgerSeen = start - 1;
    let total = 0;

    for (; ;) {
        // Build request without putting `undefined` into startLedger
        const request: rpc.Api.GetEventsRequest = cursor
            ? {
                cursor,
                filters: [
                    {
                        type: 'contract',
                        contractIds: [config.AMANA_CORE_ID],
                        // drop topics if RPC returns nothing — contractId-only is safer
                        // topics: topicFilters,
                    },
                ],
                limit: PAGE_LIMIT,
            }
            : {
                startLedger: start,
                // endLedger is optional on some SDK versions; include only if typed
                filters: [
                    {
                        type: 'contract',
                        contractIds: [config.AMANA_CORE_ID],
                    },
                ],
                limit: PAGE_LIMIT,
            };

        // If your installed SDK requires endLedger, add it on the first page only:
        // if (!cursor) (request as { endLedger?: number }).endLedger = tip;

        const res = await server.getEvents(request);

        const events = res.events ?? [];
        for (const raw of events) {
            logger.info(
                {
                    ledger: raw.ledger,
                    topic: raw.topic,
                    value: raw.value,
                    txHash: (raw as { txHash?: string }).txHash,
                },
                'raw event'
            );
            const ledger = raw.ledger;
            if (ledger > maxLedgerSeen) maxLedgerSeen = ledger;

            const parsed = parseRpcEvent(raw as Parameters<typeof parseRpcEvent>[0]);
            logger.info({ parsed, ledger: raw.ledger }, parsed ? 'parsed ok' : 'parsed NULL');
            if (!parsed) {
                logger.warn({ topic: raw.topic, value: raw.value }, 'unparsed event skipped');
                continue;
            }

            try {
                await applyEvent(db, parsed);
                total += 1;
            } catch (err) {
                logger.error({ err, kind: parsed.kind, ledger }, 'failed to apply event');
                await setCursor(db, Math.max(start - 1, ledger - 1));
                throw err;
            }
        }

        // Stop when page is short or no next cursor
        if (events.length < PAGE_LIMIT || !res.cursor) {
            break;
        }
        cursor = res.cursor;
    }
    // Advance to tip even if no matching events (avoid re-scanning empty range)
    const newCursor = Math.max(maxLedgerSeen, tip);
    await setCursor(db, newCursor);

    if (total > 0) {
        logger.info({ total, from: start, to: newCursor }, 'Indexer poll applied events');
    } else {
        logger.debug({ from: start, to: newCursor }, 'Indexer poll idle');
    }
}

export function startIndexer() {
    if (running) return;
    running = true;
    logger.info({ pollMs: POLL_MS }, 'Starting event indexer');

    const loop = async () => {
        if (!running) return;
        try {
            await pollOnce();
        } catch (err) {
            logger.error({ err }, 'Indexer poll error');
        } finally {
            if (running) {
                timer = setTimeout(loop, POLL_MS);
            }
        }
    };

    void loop();
}

export function stopIndexer() {
    running = false;
    if (timer) clearTimeout(timer);
    timer = null;
}