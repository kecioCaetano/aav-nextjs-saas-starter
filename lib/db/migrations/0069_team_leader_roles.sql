LOCK TABLE "tb_systems", "tb_roles", "tb_people_roles", "team_members" IN ACCESS EXCLUSIVE MODE;
--> statement-breakpoint
DO $$
DECLARE
  seq regclass;
  seq_value bigint;
  seq_called boolean;
  next_id bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "tb_systems" WHERE id = 1 AND name = 'Proller' AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'Active Proller system 1 is required';
  END IF;
  IF EXISTS (SELECT 1 FROM "tb_roles" WHERE id = 4 AND
    (systems_id <> 1 OR name <> 'Leader' OR deleted_at IS NOT NULL)) THEN
    RAISE EXCEPTION 'Role 4 is not the active Proller Leader role';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "tb_roles" WHERE id = 4) THEN
    INSERT INTO "tb_roles" (id, systems_id, name, description)
      VALUES (4, 1, 'Leader', 'Leader of a team');
    seq := pg_get_serial_sequence('tb_roles', 'id')::regclass;
    EXECUTE format('SELECT last_value, is_called FROM %s', seq) INTO seq_value, seq_called;
    SELECT GREATEST(MAX(id) + 1, seq_value + CASE WHEN seq_called THEN 1 ELSE 0 END)
      INTO next_id FROM "tb_roles";
    EXECUTE format('ALTER SEQUENCE %s RESTART WITH %s', seq, next_id);
  END IF;
END $$;
--> statement-breakpoint
INSERT INTO "tb_people_roles" ("people_id", "roles_id")
SELECT DISTINCT pr."people_id", 4
FROM "team_members" tm
JOIN "tb_people_roles" pr ON pr."id" = tm."people_roles_id"
WHERE tm."role" = 'owner'
ON CONFLICT ("people_id", "roles_id") WHERE "deleted_at" IS NULL DO NOTHING;
--> statement-breakpoint
ALTER TABLE "team_members" DROP COLUMN "role";
