CREATE VIEW "public"."vw_tb_quotes" AS
SELECT
  "tb_quotes"."id",
  "tb_quotes"."year",
  "tb_quotes"."make_id",
  "tb_makes"."description" AS "make_description",
  "tb_quotes"."models_id",
  "tb_models"."description" AS "model_description",
  "tb_quotes"."trims_id",
  "tb_trims"."description" AS "trim_description",
  "tb_quotes"."full_name",
  "tb_quotes"."zip_code",
  "tb_quotes"."phone",
  "tb_quotes"."description",
  "tb_quotes"."origem_type",
  "tb_quotes"."status",
  "tb_quotes"."value",
  "tb_quotes"."note",
  "tb_quotes"."created_at",
  "tb_makes"."created_at" AS "make_created_at",
  "tb_makes"."deleted_at" AS "make_deleted_at",
  "tb_models"."created_at" AS "model_created_at",
  "tb_models"."deleted_at" AS "model_deleted_at",
  "tb_trims"."created_at" AS "trim_created_at",
  "tb_trims"."deleted_at" AS "trim_deleted_at"
FROM "tb_quotes"
INNER JOIN "tb_makes"
  ON "tb_quotes"."make_id" = "tb_makes"."id"
INNER JOIN "tb_models"
  ON "tb_quotes"."models_id" = "tb_models"."id"
LEFT JOIN "tb_trims"
  ON "tb_quotes"."trims_id" = "tb_trims"."id"
WHERE "tb_quotes"."deleted_at" IS NULL;
