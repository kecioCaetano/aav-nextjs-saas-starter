CREATE VIEW "public"."vw_tb_trims" AS
SELECT "id", "description", "created_at", "deleted_at"
FROM "tb_trims"
WHERE "tb_trims"."deleted_at" IS NULL;
