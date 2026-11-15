Define it in schema.ts.
Generate a migration:
Review the generated SQL in migrations/, then apply it to the database configured by POSTGRES_URL:

---

add the fields(created_at[current time] , deleted_at) to the tables tb_companies_users_manus and tb_menus

create a new view named vw_tb_companies_users_menus with the same content of vw_tb_companies_users_menus_all. Make the new view filter where tb_companies_users deleted_at is null. show me the final query for the new view.

---
