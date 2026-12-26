ALTER TABLE "cctp_transfers" ADD COLUMN "message" text;--> statement-breakpoint
ALTER TABLE "cctp_transfers" ADD COLUMN "attestation" text;--> statement-breakpoint
ALTER TABLE "cctp_transfers" ADD COLUMN "forward_tx" text;--> statement-breakpoint
ALTER TABLE "cctp_transfers" ADD COLUMN "source_domain" integer;