ALTER TABLE "invoices" ADD COLUMN "terms_locked_at" timestamp with time zone;--> statement-breakpoint
-- Invoices created before term locking stay payable.
UPDATE "invoices" SET "terms_locked_at" = now();
