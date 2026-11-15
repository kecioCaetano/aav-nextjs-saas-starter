CREATE VIEW "public"."vw_tb_quotes_photos" AS
SELECT
  "tb_quotes"."id",
  "tb_quotes"."year",
  "tb_quotes"."make_id",
  "tb_quotes"."models_id",
  "tb_quotes"."trims_id",
  "tb_quotes"."full_name",
  "tb_quotes"."zip_code",
  "tb_quotes"."phone",
  "tb_quotes"."description",
  "tb_quotes"."origem_type",
  "tb_quotes"."status",
  "tb_quotes"."value",
  "tb_quotes"."note",
  "tb_quotes"."created_at",
  "tb_quotes_photos"."id" AS "photo_id",
  "tb_quotes_photos"."vehicle_id",
  "tb_quotes_photos"."url_photo",
  "tb_quotes_photos"."type" AS "photo_type",
  "tb_quotes_photos"."created_at" AS "photo_created_at",
  "tb_quotes_photos"."deleted_at" AS "photo_deleted_at"
FROM "tb_quotes"
LEFT JOIN "tb_quotes_photos"
  ON "tb_quotes_photos"."quotes_id" = "tb_quotes"."id"
WHERE "tb_quotes_photos"."deleted_at" IS NULL;
