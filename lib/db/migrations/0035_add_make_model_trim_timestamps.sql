ALTER TABLE "tb_makes" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "tb_makes" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "tb_models" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "tb_models" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "tb_trims" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "tb_trims" ADD COLUMN "deleted_at" timestamp;
