CREATE TABLE "tb_people_roles" (
	"id" serial PRIMARY KEY NOT NULL,
	"people_id" integer NOT NULL,
	"roles_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "tb_roles" (
	"id" serial PRIMARY KEY NOT NULL,
	"systems_id" integer NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "tb_systems" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "tb_people_roles" ADD CONSTRAINT "tb_people_roles_people_id_tb_people_id_fk" FOREIGN KEY ("people_id") REFERENCES "public"."tb_people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tb_people_roles" ADD CONSTRAINT "tb_people_roles_roles_id_tb_roles_id_fk" FOREIGN KEY ("roles_id") REFERENCES "public"."tb_roles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tb_roles" ADD CONSTRAINT "tb_roles_systems_id_tb_systems_id_fk" FOREIGN KEY ("systems_id") REFERENCES "public"."tb_systems"("id") ON DELETE no action ON UPDATE no action;