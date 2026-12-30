import { doublePrecision,
  pgTable,
  bigserial,
  bigint,
  text,
  integer,
  numeric,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';

/** Invoice status — matches contract + frontend */
export const invoiceStatuses = ['Created', 'Funded', 'Released', 'Cancelled'] as const;
export type InvoiceStatus = (typeof invoiceStatuses)[number];

/** Event types from roadmap / contract topics */
export const eventTypes = [
  'inv_crt',
  'inv_fnd',
  'inv_rel',
  'inv_cnl',
  'sav_wth',
  'yld_act',
] as const;
export type EventType = (typeof eventTypes)[number];

/** Savings movement kinds */
export const savingsKinds = ['yield', 'withdrawal', 'autosave'] as const;
export type SavingsKind = (typeof savingsKinds)[number];

/** CCTP transfer lifecycle */
export const cctpStatuses = [
  'pending',
  'attested',
  'forwarded',
  'claimed',
  'failed',
] as const;
export type CctpStatus = (typeof cctpStatuses)[number];

/** Milestone lifecycle — off-chain only (Phase C) */
export const milestoneStatuses = [
  'pending',
  'submitted',
  'accepted',
  'rejected',
  'auto_released',
] as const;
export type MilestoneStatus = (typeof milestoneStatuses)[number];

// ---------------------------------------------------------------------------
// invoices — mirror of on-chain invoice registry
// ---------------------------------------------------------------------------
export const invoices = pgTable(
  'invoices',
  {
    id: bigint('id', { mode: 'bigint' }).primaryKey(), // contract invoice id
    freelancer: text('freelancer').notNull(), // Passkey / G… address
    client: text('client'), // optional until fund/release path sets it
    amount: numeric('amount', { precision: 20, scale: 7 }).notNull(), // 7-dec USDC
    saveBps: integer('save_bps').notNull(), // e.g. 2000 = 20%
    status: text('status').notNull(), // Created | Funded | Released | Cancelled
    muxedId: bigint('muxed_id', { mode: 'bigint' }).notNull(),
    claimHash: text('claim_hash'), // hash only — never store clear claim secret
    autoReleaseEnabled: integer('auto_release_enabled').notNull().default(0), // 0/1 boolean
    autoReleaseMaxUsd: numeric('auto_release_max_usd', { precision: 20, scale: 7 }),
    autoReleaseConfidenceMin: numeric('auto_release_confidence_min', {
      precision: 4,
      scale: 3,
    }).default('0.850'),
    /** Set once. After this, milestones and auto-release policy can't change. */
    termsLockedAt: timestamp('terms_locked_at', { withTimezone: true }),
    reviewWindowHours: doublePrecision('review_window_hours').notNull().default(24),
    description: text('description'),
    createdAt: timestamp('created_at', { withTimezone: true }),
    fundedAt: timestamp('funded_at', { withTimezone: true }),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex('invoices_muxed_id_uidx').on(t.muxedId),
    index('invoices_freelancer_idx').on(t.freelancer),
    index('invoices_status_idx').on(t.status),
    index('invoices_created_at_idx').on(t.createdAt),
  ]
);

// ---------------------------------------------------------------------------
// events — append-only log (activity feed source)
// ---------------------------------------------------------------------------
export const events = pgTable(
  'events',
  {
    id: bigserial('id', { mode: 'bigint' }).primaryKey(),
    invoiceId: bigint('invoice_id', { mode: 'bigint' }).references(() => invoices.id),
    type: text('type').notNull(), // inv_crt, inv_fnd, …
    payload: jsonb('payload').$type<Record<string, unknown>>(),
    txHash: text('tx_hash'),
    ledger: bigint('ledger', { mode: 'bigint' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('events_invoice_id_idx').on(t.invoiceId),
    index('events_type_idx').on(t.type),
    index('events_created_at_idx').on(t.createdAt),
    index('events_ledger_idx').on(t.ledger),
  ]
);

// ---------------------------------------------------------------------------
// savings_balances — one row per freelancer
// ---------------------------------------------------------------------------
export const savingsBalances = pgTable('savings_balances', {
  freelancer: text('freelancer').primaryKey(),
  principal: numeric('principal', { precision: 20, scale: 7 }).notNull().default('0'),
  shares: numeric('shares', { precision: 30, scale: 0 }),
  lastUpdated: timestamp('last_updated', { withTimezone: true }).defaultNow(),
});

// ---------------------------------------------------------------------------
// savings_movements — history for savings screen + activity
// ---------------------------------------------------------------------------
export const savingsMovements = pgTable(
  'savings_movements',
  {
    id: bigserial('id', { mode: 'bigint' }).primaryKey(),
    freelancer: text('freelancer').notNull(),
    kind: text('kind').notNull(), // yield | withdrawal | autosave
    amount: numeric('amount', { precision: 20, scale: 7 }).notNull(), // signed ok
    invoiceId: bigint('invoice_id', { mode: 'bigint' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('savings_movements_freelancer_idx').on(t.freelancer),
    index('savings_movements_created_at_idx').on(t.createdAt),
  ]
);

// ---------------------------------------------------------------------------
// cctp_transfers — claimer state machine (B4)
// ---------------------------------------------------------------------------
export const cctpTransfers = pgTable(
  'cctp_transfers',
  {
    id: bigserial('id', { mode: 'bigint' }).primaryKey(),
    muxedId: bigint('muxed_id', { mode: 'bigint' }),
    amountEvm: numeric('amount_evm', { precision: 20, scale: 6 }), // 6-dec
    amountStellar: numeric('amount_stellar', { precision: 20, scale: 7 }), // 7-dec
    sourceChain: text('source_chain'),
    burnTx: text('burn_tx'),
    message: text('message'),           // hex CCTP message from Iris
    attestation: text('attestation'),   // hex attestation from Iris
    forwardTx: text('forward_tx'),      // Stellar tx hash of mint_and_forward
    sourceDomain: integer('source_domain'), // e.g. 6 = Base
    status: text('status').notNull().default('pending'),
    onDepositTx: text('on_deposit_tx'),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index('cctp_transfers_muxed_id_idx').on(t.muxedId),
    index('cctp_transfers_status_idx').on(t.status),
    index('cctp_transfers_burn_tx_idx').on(t.burnTx),
  ]
);

// ---------------------------------------------------------------------------
// indexer_state — last processed ledger (prep for B3)
// ---------------------------------------------------------------------------
export const indexerState = pgTable('indexer_state', {
  key: text('key').primaryKey(), // e.g. 'soroban_events'
  lastLedger: bigint('last_ledger', { mode: 'bigint' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

// ---------------------------------------------------------------------------
// milestones — deliverable checklist per invoice (Phase C3)
// ---------------------------------------------------------------------------
export const milestones = pgTable(
  'milestones',
  {
    id: bigserial('id', { mode: 'bigint' }).primaryKey(),
    invoiceId: bigint('invoice_id', { mode: 'bigint' })
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    /** JSON array of URL strings — never secrets */
    deliverableUrls: jsonb('deliverable_urls').$type<string[]>().default([]),
    status: text('status').notNull().default('pending'),
    amount: numeric('amount', { precision: 20, scale: 7 }), // optional sub-amount
    sortOrder: integer('sort_order').notNull().default(0),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    reviewNote: text('review_note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('milestones_invoice_id_idx').on(t.invoiceId),
    index('milestones_status_idx').on(t.status),
  ]
);

// ---------------------------------------------------------------------------
// claim_secrets — encrypted opt-in custody (Phase C4)
// NEVER select ciphertext into list/get invoice responses.
// ---------------------------------------------------------------------------
export const claimSecrets = pgTable(
  'claim_secrets',
  {
    invoiceId: bigint('invoice_id', { mode: 'bigint' })
      .primaryKey()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    /** base64 ciphertext (AES-GCM) */
    ciphertext: text('ciphertext').notNull(),
    /** base64 12-byte IV */
    nonce: text('nonce').notNull(),
    /** key rotation id, e.g. "v1" */
    keyId: text('key_id').notNull().default('v1'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    /** set after successful release_with_secret */
    usedAt: timestamp('used_at', { withTimezone: true }),
  },
  (t) => [index('claim_secrets_used_at_idx').on(t.usedAt)]
);

// ---------------------------------------------------------------------------
// ai_release_runs — Gemini evaluation audit (Phase C5)
// NEVER store claim secrets or private keys here.
// ---------------------------------------------------------------------------
export const aiReleaseRuns = pgTable(
  'ai_release_runs',
  {
    id: bigserial('id', { mode: 'bigint' }).primaryKey(),
    invoiceId: bigint('invoice_id', { mode: 'bigint' })
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    milestoneId: bigint('milestone_id', { mode: 'bigint' }).references(
      () => milestones.id,
      { onDelete: 'set null' }
    ),
    promptVersion: text('prompt_version').notNull(),
    /** What we sent (sanitized — no secrets) */
    inputSnapshot: jsonb('input_snapshot').$type<Record<string, unknown>>(),
    /** Parsed model decision */
    recommendation: text('recommendation'), // release | partial | hold
    releasePercent: numeric('release_percent', { precision: 6, scale: 2 }),
    confidence: numeric('confidence', { precision: 4, scale: 3 }),
    reasons: jsonb('reasons').$type<string[]>(),
    risks: jsonb('risks').$type<string[]>(),
    /** Raw model text (truncated) for debugging — still no secrets in prompt */
    rawResponse: text('raw_response'),
    /** C6 will set: pending | passed | failed_guardrail | released | deferred_to_client | error */
    guardrailResult: text('guardrail_result'),
    txHash: text('tx_hash'),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('ai_release_runs_invoice_id_idx').on(t.invoiceId),
    index('ai_release_runs_milestone_id_idx').on(t.milestoneId),
    index('ai_release_runs_created_at_idx').on(t.createdAt),
  ]
);
