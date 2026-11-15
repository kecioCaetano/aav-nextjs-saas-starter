CREATE VIEW "public"."vw_tb_models" AS
SELECT "id", "description", "created_at", "deleted_at"
FROM "tb_models"
WHERE "tb_models"."deleted_at" IS NULL;
