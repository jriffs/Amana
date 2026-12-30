ALTER TABLE "invoices" ALTER COLUMN "review_window_hours" SET DATA TYPE double precision;--> statement-breakpoint
ALTER TABLE "invoices" ALTER COLUMN "review_window_hours" SET DEFAULT 24;