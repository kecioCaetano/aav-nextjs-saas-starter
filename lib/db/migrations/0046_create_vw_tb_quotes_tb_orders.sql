CREATE VIEW "public"."vw_tb_quotes_tb_orders" AS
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
  "tb_orders"."id" AS "order_id",
  "tb_people"."id" AS "people_id",
  "tb_people"."name" AS "people_name",
  "tb_orders"."cost",
  "tb_orders"."dt_towing",
  "tb_orders"."dt_open",
  "tb_orders"."dt_processing",
  "tb_orders"."dt_closed"
FROM "tb_quotes"
LEFT JOIN "tb_orders"
  ON "tb_orders"."quotes_id" = "tb_quotes"."id"
INNER JOIN "tb_people"
  ON "tb_orders"."people_id" = "tb_people"."id"
WHERE "tb_orders"."dt_closed" IS NULL;
