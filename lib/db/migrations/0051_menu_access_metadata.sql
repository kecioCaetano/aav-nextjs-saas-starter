ALTER TABLE "tb_menus"
  ADD COLUMN "menu_key" varchar(100),
  ADD COLUMN "translation_key" varchar(100),
  ADD COLUMN "icon" varchar(100),
  ADD COLUMN "display_order" integer NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE UNIQUE INDEX "tb_menus_menu_key_unique" ON "tb_menus" ("menu_key");
--> statement-breakpoint
CREATE OR REPLACE VIEW "public"."vw_tb_menus_all" AS
SELECT "id", "name", "url", "menu_id", "created_at", "deleted_at",
       "menu_key", "translation_key", "icon", "display_order"
FROM "tb_menus";
--> statement-breakpoint
CREATE OR REPLACE VIEW "public"."vw_tb_menus" AS
SELECT "id", "name", "url", "menu_id", "created_at", "deleted_at",
       "menu_key", "translation_key", "icon", "display_order"
FROM "tb_menus"
WHERE "tb_menus"."deleted_at" IS NULL;
--> statement-breakpoint
CREATE OR REPLACE VIEW "public"."vw_tb_companies_users_menus_all" AS
SELECT "tb_companies"."id" AS "company_id", "tb_companies"."name" AS "company_name",
       "tb_companies_users"."id" AS "company_users_id", "tb_companies_users"."user_id",
       "tb_companies_users"."created_at", "tb_companies_users"."deleted_at",
       "tb_menus"."id" AS "menu_id", "tb_menus"."name" AS "menu_name",
       "tb_menus"."url" AS "menu_url", "tb_menus"."menu_id" AS "parent_menu_id",
       "tb_companies_users_menus"."read_only",
       "tb_companies"."created_at" AS "company_created_at",
       "tb_companies"."deleted_at" AS "company_deleted_at",
       "tb_menus"."created_at" AS "menu_created_at",
       "tb_menus"."deleted_at" AS "menu_deleted_at",
       "tb_companies_users_menus"."created_at" AS "company_user_menu_created_at",
       "tb_companies_users_menus"."deleted_at" AS "company_user_menu_deleted_at",
       "tb_menus"."menu_key", "tb_menus"."translation_key",
       "tb_menus"."icon", "tb_menus"."display_order"
FROM "tb_companies"
LEFT JOIN "tb_companies_users" ON "tb_companies_users"."companies_id" = "tb_companies"."id"
LEFT JOIN "tb_companies_users_menus" ON "tb_companies_users_menus"."company_users_id" = "tb_companies_users"."id"
INNER JOIN "tb_menus" ON "tb_menus"."id" = "tb_companies_users_menus"."menu_id";
--> statement-breakpoint
CREATE OR REPLACE VIEW "public"."vw_tb_companies_users_menus" AS
SELECT "tb_companies"."id" AS "company_id", "tb_companies"."name" AS "company_name",
       "tb_companies_users"."id" AS "company_users_id", "tb_companies_users"."user_id",
       "tb_companies_users"."created_at", "tb_companies_users"."deleted_at",
       "tb_menus"."id" AS "menu_id", "tb_menus"."name" AS "menu_name",
       "tb_menus"."url" AS "menu_url", "tb_menus"."menu_id" AS "parent_menu_id",
       "tb_companies_users_menus"."read_only",
       "tb_companies"."created_at" AS "company_created_at",
       "tb_companies"."deleted_at" AS "company_deleted_at",
       "tb_menus"."created_at" AS "menu_created_at",
       "tb_menus"."deleted_at" AS "menu_deleted_at",
       "tb_companies_users_menus"."created_at" AS "company_user_menu_created_at",
       "tb_companies_users_menus"."deleted_at" AS "company_user_menu_deleted_at",
       "tb_menus"."menu_key", "tb_menus"."translation_key",
       "tb_menus"."icon", "tb_menus"."display_order"
FROM "tb_companies"
LEFT JOIN "tb_companies_users" ON "tb_companies_users"."companies_id" = "tb_companies"."id"
LEFT JOIN "tb_companies_users_menus" ON "tb_companies_users_menus"."company_users_id" = "tb_companies_users"."id"
INNER JOIN "tb_menus" ON "tb_menus"."id" = "tb_companies_users_menus"."menu_id"
WHERE "tb_companies_users_menus"."deleted_at" IS NULL;