CREATE TABLE "cctp_transfers" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"muxed_id" bigint,
	"amount_evm" numeric(20, 6),
	"amount_stellar" numeric(20, 7),
	"source_chain" text,
	"burn_tx" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"on_deposit_tx" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"invoice_id" bigint,
	"type" text NOT NULL,
	"payload" jsonb,
	"tx_hash" text,
	"ledger" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "indexer_state" (
	"key" text PRIMARY KEY NOT NULL,
	"last_ledger" bigint,
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" bigint PRIMARY KEY NOT NULL,
	"freelancer" text NOT NULL,
	"client" text,
	"amount" numeric(20, 7) NOT NULL,
	"save_bps" integer NOT NULL,
	"status" text NOT NULL,
	"muxed_id" bigint NOT NULL,
	"claim_hash" text,
	"description" text,
	"created_at" timestamp with time zone,
	"funded_at" timestamp with time zone,
	"released_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "savings_balances" (
	"freelancer" text PRIMARY KEY NOT NULL,
	"principal" numeric(20, 7) DEFAULT '0' NOT NULL,
	"shares" numeric(30, 0),
	"last_updated" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "savings_movements" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"freelancer" text NOT NULL,
	"kind" text NOT NULL,
	"amount" numeric(20, 7) NOT NULL,
	"invoice_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cctp_transfers_muxed_id_idx" ON "cctp_transfers" USING btree ("muxed_id");--> statement-breakpoint
CREATE INDEX "cctp_transfers_status_idx" ON "cctp_transfers" USING btree ("status");--> statement-breakpoint
CREATE INDEX "cctp_transfers_burn_tx_idx" ON "cctp_transfers" USING btree ("burn_tx");--> statement-breakpoint
CREATE INDEX "events_invoice_id_idx" ON "events" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX "events_type_idx" ON "events" USING btree ("type");--> statement-breakpoint
CREATE INDEX "events_created_at_idx" ON "events" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "events_ledger_idx" ON "events" USING btree ("ledger");--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_muxed_id_uidx" ON "invoices" USING btree ("muxed_id");--> statement-breakpoint
CREATE INDEX "invoices_freelancer_idx" ON "invoices" USING btree ("freelancer");--> statement-breakpoint
CREATE INDEX "invoices_status_idx" ON "invoices" USING btree ("status");--> statement-breakpoint
CREATE INDEX "invoices_created_at_idx" ON "invoices" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "savings_movements_freelancer_idx" ON "savings_movements" USING btree ("freelancer");--> statement-breakpoint
CREATE INDEX "savings_movements_created_at_idx" ON "savings_movements" USING btree ("created_at");