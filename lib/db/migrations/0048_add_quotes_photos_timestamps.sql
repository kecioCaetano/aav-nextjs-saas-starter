ALTER TABLE "tb_quotes_photos" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "tb_quotes_photos" ADD COLUMN "deleted_at" timestamp;
