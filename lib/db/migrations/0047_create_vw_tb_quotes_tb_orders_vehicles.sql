CREATE VIEW "public"."vw_tb_quotes_tb_orders_vehicles" AS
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
  "tb_orders"."people_id",
  "tb_orders"."cost",
  "tb_orders"."dt_towing",
  "tb_orders"."dt_open",
  "tb_orders"."dt_processing",
  "tb_orders"."dt_closed",
  "tb_orders_vehicles"."id" AS "order_vehicle_id",
  "tb_orders_vehicles"."addresses_id",
  "tb_orders_vehicles"."created_at" AS "order_vehicle_created_at",
  "tb_orders_vehicles"."deleted_at" AS "order_vehicle_deleted_at",
  "tb_vehicles"."id" AS "vehicle_id",
  "tb_vehicles"."vim" AS "vehicle_vim",
  "tb_vehicles"."year" AS "vehicle_year",
  "tb_vehicles"."make" AS "vehicle_make",
  "tb_vehicles"."model" AS "vehicle_model",
  "tb_vehicles"."trims" AS "vehicle_trims",
  "tb_vehicles"."mileage" AS "vehicle_mileage",
  "tb_vehicles"."fuel_type_primary" AS "vehicle_fuel_type_primary",
  "tb_vehicles"."type" AS "vehicle_type",
  "tb_vehicles"."note" AS "vehicle_note",
  "tb_vehicles"."ownership" AS "vehicle_ownership",
  "tb_vehicles"."title" AS "vehicle_title",
  "tb_vehicles"."plate" AS "vehicle_plate",
  "tb_vehicles"."company_id" AS "vehicle_company_id",
  "tb_vehicles"."latitude" AS "vehicle_latitude",
  "tb_vehicles"."longitude" AS "vehicle_longitude",
  "tb_vehicles"."created_at" AS "vehicle_created_at",
  "tb_vehicles"."updated_at" AS "vehicle_updated_at",
  "tb_vehicles"."deleted_at" AS "vehicle_deleted_at"
FROM "tb_quotes"
LEFT JOIN "tb_orders"
  ON "tb_orders"."quotes_id" = "tb_quotes"."id"
INNER JOIN "tb_orders_vehicles"
  ON "tb_orders_vehicles"."orders_id" = "tb_orders"."id"
INNER JOIN "tb_vehicles"
  ON "tb_vehicles"."id" = "tb_orders_vehicles"."vehicles_id"
WHERE "tb_orders_vehicles"."deleted_at" IS NULL;
