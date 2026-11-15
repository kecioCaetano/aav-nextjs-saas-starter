CREATE VIEW "public"."vw_tb_makes" AS
SELECT "id", "description", "created_at", "deleted_at"
FROM "tb_makes"
WHERE "tb_makes"."deleted_at" IS NULL;
