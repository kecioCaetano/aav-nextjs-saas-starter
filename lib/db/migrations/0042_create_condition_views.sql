CREATE VIEW "public"."vw_tb_conditions_all" AS
SELECT "id", "description", "created_at", "deleted_at"
FROM "tb_conditions";--> statement-breakpoint
CREATE VIEW "public"."vw_tb_conditions" AS
SELECT "id", "description", "created_at", "deleted_at"
FROM "tb_conditions"
WHERE "tb_conditions"."deleted_at" IS NULL;
