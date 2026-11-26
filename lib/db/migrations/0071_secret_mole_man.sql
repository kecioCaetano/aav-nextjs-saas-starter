CREATE TABLE "signup_verifications" (
	"email" varchar(255) PRIMARY KEY NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"invitation_id" integer,
	"price_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "signup_verifications_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "tb_people" ADD COLUMN "email_verified_at" timestamp;--> statement-breakpoint
CREATE INDEX "signup_verifications_expires_at_idx" ON "signup_verifications" USING btree ("expires_at");