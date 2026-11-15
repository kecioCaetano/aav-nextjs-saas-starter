ALTER TABLE "tb_conditions" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "tb_conditions" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
CREATE OR REPLACE VIEW "public"."vw_tb_vehicle_conditions_all" AS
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
  "tb_vehicles"."latitude",
  "tb_vehicles"."longitude",
  "tb_vehicles"."created_at",
  "tb_vehicles"."updated_at",
  "tb_vehicles"."deleted_at",
  "tb_conditions"."id" AS "condition_id",
  "tb_conditions"."description" AS "condition_description",
  "tb_vehicle_conditions"."created_at" AS "condition_created_at",
  "tb_vehicle_conditions"."deleted_at" AS "condition_deleted_at",
  "tb_conditions"."created_at" AS "condition_entity_created_at",
  "tb_conditions"."deleted_at" AS "condition_entity_deleted_at"
FROM "tb_vehicles"
LEFT JOIN "tb_vehicle_conditions"
  ON "tb_vehicle_conditions"."vehicle_id" = "tb_vehicles"."id"
INNER JOIN "tb_conditions"
  ON "tb_conditions"."id" = "tb_vehicle_conditions"."conditions_id";
