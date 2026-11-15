Define it in schema.ts.
Generate a migration:
Review the generated SQL in migrations/, then apply it to the database configured by POSTGRES_URL:

---

add the fields(created_at[current time] , deleted_at) to the tables tb_companies_users_manus and tb_menus

create a new view named vw_tb_companies_users_menus with the same content of vw_tb_companies_users_menus_all. Make the new view filter where tb_companies_users deleted_at is null. show me the final query for the new view.

at table tb_companies_users_menus, alter field read-only to read_only

vw_tb_companies_users_menus_all
vw_tb_people_all
vw_tb_people_addresses_all
vw_tb_people_tb_orders_all
vw_tb_people_tb_orders_vehicles_all
vw_tb_makes_all
vw_tb_models_all
vw_tb_trims_all
vw_tb_vehicles_all
vw_tb_vehicle_conditions_all
vw_tb_quotes_all
vw_tb_quotes_photos_all
vw_tb_quotes_tb_orders_all
vw_tb_quotes_tb_orders_vehicles_all

---

In this chat, run /sandbox policy to inspect the effective network policy.
Open Settings (Ctrl+,) and search for chat.agent.sandbox.network.
Ensure Allow Network is enabled. If Allowed Domains has a list, add

ep-super-tooth-b8e6kug0-pooler.c-14.us-east-1.aws.neon.tech
