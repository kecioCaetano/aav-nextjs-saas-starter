ALTER TABLE "tb_companies_users_menus"
RENAME COLUMN "read-only" TO "read_only";--> statement-breakpoint
ALTER VIEW "public"."vw_tb_companies_users_menus"
RENAME COLUMN "read-only" TO "read_only";--> statement-breakpoint
ALTER VIEW "public"."vw_tb_companies_users_menus_all"
RENAME COLUMN "read-only" TO "read_only";
