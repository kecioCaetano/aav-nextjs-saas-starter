DROP VIEW "public"."vw_tb_menus";--> statement-breakpoint
DROP VIEW "public"."vw_tb_menus_all";--> statement-breakpoint
ALTER TABLE "tb_menus" ADD COLUMN "systems_id" integer;--> statement-breakpoint
ALTER TABLE "tb_menus" ADD CONSTRAINT "tb_menus_systems_id_tb_systems_id_fk" FOREIGN KEY ("systems_id") REFERENCES "public"."tb_systems"("id") ON DELETE no action ON UPDATE no action;