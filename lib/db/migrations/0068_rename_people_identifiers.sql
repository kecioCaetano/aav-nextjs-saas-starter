ALTER TYPE "public"."pessoa_type" RENAME TO "people_type";
--> statement-breakpoint
ALTER INDEX "public"."tb_pessoa_email_idx" RENAME TO "tb_people_email_idx";
--> statement-breakpoint
ALTER SEQUENCE "public"."tb_pessoa_id_seq" RENAME TO "tb_people_id_seq";
--> statement-breakpoint
ALTER TABLE "tb_people" RENAME CONSTRAINT "tb_pessoa_pkey" TO "tb_people_pkey";
--> statement-breakpoint
DO $$
DECLARE
  constraint_name text;
BEGIN
  FOR constraint_name IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'tb_people'::regclass
      AND conname IN ('tb_pessoa_id_not_null', 'tb_pessoa_email_not_null',
                      'tb_pessoa_type_not_null', 'tb_pessoa_created_at_not_null')
  LOOP
    EXECUTE format('ALTER TABLE tb_people RENAME CONSTRAINT %I TO %I',
      constraint_name, replace(constraint_name, 'tb_pessoa_', 'tb_people_'));
  END LOOP;
END $$;
