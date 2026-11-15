CREATE VIEW "public"."vw_tb_makes" AS (select "id", "description" from "tb_makes");--> statement-breakpoint
CREATE VIEW "public"."vw_tb_models" AS (select "id", "description" from "tb_models");--> statement-breakpoint
CREATE VIEW "public"."vw_tb_trims" AS (select "id", "description" from "tb_trims");