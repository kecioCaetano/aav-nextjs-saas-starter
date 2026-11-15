CREATE VIEW "public"."vw_tb_vehicles" AS
SELECT
  "tb_vehicles"."id",
  "tb_vehicles"."vim",
  "tb_vehicles"."year",
  "tb_vehicles"."make",
  "tb_vehicles"."model",
  "tb_vehicles"."trims",
  "tb_vehicles"."mileage",
  "tb_vehicles"."fuel_type_primary",
  "tb_vehicles"."type",
  "tb_vehicles"."note",
  "tb_vehicles"."ownership",
  "tb_vehicles"."title",
  "tb_vehicles"."plate",
  "tb_vehicles"."company_id",
  "tb_companies"."name" AS "company_name",
  "tb_vehicles"."latitude",
  "tb_vehicles"."longitude",
  "tb_vehicles"."created_at",
  "tb_vehicles"."updated_at",
  "tb_vehicles"."deleted_at",
  "tb_companies"."created_at" AS "company_created_at",
  "tb_companies"."deleted_at" AS "company_deleted_at"
FROM "tb_vehicles"
INNER JOIN "tb_companies"
  ON "tb_vehicles"."company_id" = "tb_companies"."id"
WHERE "tb_vehicles"."deleted_at" IS NULL;
