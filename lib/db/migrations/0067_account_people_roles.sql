LOCK TABLE "users", "team_members", "activity_logs", "invitations", "tb_systems", "tb_roles" IN ACCESS EXCLUSIVE MODE;
--> statement-breakpoint
DO $$
DECLARE
  next_id bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM "users") OR EXISTS (SELECT 1 FROM "team_members")
    OR EXISTS (SELECT 1 FROM "activity_logs") OR EXISTS (SELECT 1 FROM "invitations") THEN
    RAISE EXCEPTION 'Cannot replace users with person roles while legacy account data exists; map the data first';
  END IF;

  IF EXISTS (SELECT 1 FROM "tb_systems" WHERE id = 1 AND (name <> 'Proller' OR deleted_at IS NOT NULL)) THEN
    RAISE EXCEPTION 'System 1 is not the active Proller account system';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "tb_systems" WHERE id = 1) THEN
    INSERT INTO "tb_systems" (id, name) VALUES (1, 'Proller');
    SELECT GREATEST(MAX(id) + 1, 2) INTO next_id FROM "tb_systems";
    EXECUTE format('ALTER SEQUENCE %s RESTART WITH %s', pg_get_serial_sequence('tb_systems', 'id'), next_id);
  END IF;

  IF EXISTS (SELECT 1 FROM "tb_roles" WHERE id = 1 AND
    (systems_id <> 1 OR name <> 'User' OR deleted_at IS NOT NULL)) THEN
    RAISE EXCEPTION 'Role 1 is not the active Proller User account role';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "tb_roles" WHERE id = 1) THEN
    INSERT INTO "tb_roles" (id, systems_id, name) VALUES (1, 1, 'User');
    SELECT GREATEST(MAX(id) + 1, 2) INTO next_id FROM "tb_roles";
    EXECUTE format('ALTER SEQUENCE %s RESTART WITH %s', pg_get_serial_sequence('tb_roles', 'id'), next_id);
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "activity_logs" DROP CONSTRAINT "activity_logs_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "team_members" DROP CONSTRAINT "team_members_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "invitations" DROP CONSTRAINT "invitations_invited_by_users_id_fk";
--> statement-breakpoint
ALTER TABLE "activity_logs" RENAME COLUMN "user_id" TO "people_roles_id";
--> statement-breakpoint
ALTER TABLE "team_members" RENAME COLUMN "user_id" TO "people_roles_id";
--> statement-breakpoint
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_people_roles_id_tb_people_roles_id_fk"
  FOREIGN KEY ("people_roles_id") REFERENCES "public"."tb_people_roles"("id");
--> statement-breakpoint
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_people_roles_id_tb_people_roles_id_fk"
  FOREIGN KEY ("people_roles_id") REFERENCES "public"."tb_people_roles"("id");
--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_invited_by_tb_people_roles_id_fk"
  FOREIGN KEY ("invited_by") REFERENCES "public"."tb_people_roles"("id");
--> statement-breakpoint
DROP TABLE "users";
--> statement-breakpoint
ALTER TABLE "tb_people" ALTER COLUMN "name" DROP NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "tb_people_account_email_unique" ON "tb_people" ("email") WHERE "password_hash" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "tb_people_roles_active_unique" ON "tb_people_roles" ("people_id", "roles_id") WHERE "deleted_at" IS NULL;
