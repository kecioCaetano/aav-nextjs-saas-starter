import { getTableConfig, getViewConfig, PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { companiesUsersMenus, menus, vwTbCompaniesUsersMenus, vwTbCompaniesUsersMenusAll, vwTbMenus, vwTbMenusAll } from '@/lib/db/schema';

describe('menu timestamps', () => {
  it('filters deleted company-user-menu links while retaining the all-view query', () => {
    const dialect = new PgDialect();
    const all = dialect.sqlToQuery(getViewConfig(vwTbCompaniesUsersMenusAll).query);
    const active = dialect.sqlToQuery(getViewConfig(vwTbCompaniesUsersMenus).query);
    expect(active.sql).toBe(`${all.sql} where "tb_companies_users_menus"."deleted_at" is null`);
    expect(active.params).toEqual([]);
  });

  it('filters deleted menus without changing the all-view columns', () => {
    const dialect = new PgDialect();
    const all = dialect.sqlToQuery(getViewConfig(vwTbMenusAll).query);
    const active = dialect.sqlToQuery(getViewConfig(vwTbMenus).query);
    expect(active.sql).toBe(`${all.sql} where "tb_menus"."deleted_at" is null`);
    expect(active.params).toEqual([]);
  });

  it('selects all menu fields from the menus table', () => {
    const query = new PgDialect().sqlToQuery(getViewConfig(vwTbMenusAll).query);
    expect(query.sql).toBe(
      'select "id", "name", "url", "menu_id", "created_at", "deleted_at", "menu_key", "translation_key", "icon", "display_order" from "tb_menus"',
    );
    expect(query.params).toEqual([]);
  });

  it('defines menu metadata and a unique stable key', () => {
    const config = getTableConfig(menus);
    for (const name of ['menu_key', 'translation_key', 'icon']) {
      expect(config.columns.find((column) => column.name === name).notNull).toBe(false);
    }
    const displayOrder = config.columns.find((column) => column.name === 'display_order');
    expect(displayOrder.notNull).toBe(true);
    expect(displayOrder.default).toBe(0);
    expect(config.indexes.some((item) =>
      item.config.name === 'tb_menus_menu_key_unique' && item.config.unique
    )).toBe(true);
  });

  it.each([
    ['tb_menus', menus],
    ['tb_companies_users_menus', companiesUsersMenus],
  ])('defines creation and deletion timestamps on %s', (_name, table) => {
    const columns = getTableConfig(table).columns;
    const createdAt = columns.find((column) => column.name === 'created_at');
    const deletedAt = columns.find((column) => column.name === 'deleted_at');

    expect(createdAt.notNull).toBe(true);
    expect(new PgDialect().sqlToQuery(createdAt.default).sql).toBe('now()');
    expect(deletedAt.notNull).toBe(false);
    expect(deletedAt.hasDefault).toBe(false);
  });

  it('exposes both menu and company-user-menu timestamps in the view', () => {
    const query = new PgDialect().sqlToQuery(getViewConfig(vwTbCompaniesUsersMenusAll).query).sql;
    expect(query).toContain('"tb_menus"."created_at" as "menu_created_at"');
    expect(query).toContain('"tb_menus"."deleted_at" as "menu_deleted_at"');
    expect(query).toContain('"tb_companies_users_menus"."created_at" as "company_user_menu_created_at"');
    expect(query).toContain('"tb_companies_users_menus"."deleted_at" as "company_user_menu_deleted_at"');
    for (const name of ['menu_key', 'translation_key', 'icon', 'display_order']) {
      expect(query).toContain(`"tb_menus"."${name}"`);
    }
  });

  it('includes company-user-menu links regardless of deletion status', () => {
    const query = new PgDialect().sqlToQuery(getViewConfig(vwTbCompaniesUsersMenusAll).query);
    expect(query.sql).not.toContain(' where ');
    expect(query.params).toEqual([]);
  });
});
