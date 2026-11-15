import { getTableConfig, getViewConfig, PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  companies,
  vwTbCompanies,
  vwTbCompaniesAll,
  vwTbCompaniesUsers,
  vwTbCompaniesUsersAll,
  vwTbCompaniesUsersMenusAll,
  vwTbPeopleAll,
  vwTbVehiclesAll,
} from '@/lib/db/schema';

describe('company timestamps', () => {
  it('filters company users without changing the all-view joins or columns', () => {
    const dialect = new PgDialect();
    const all = dialect.sqlToQuery(getViewConfig(vwTbCompaniesUsersAll).query);
    const active = dialect.sqlToQuery(getViewConfig(vwTbCompaniesUsers).query);
    expect(active.sql).toBe(`${all.sql} where "tb_companies_users"."deleted_at" is null`);
    expect(active.params).toEqual([]);
  });

  it('selects active companies from the companies table', () => {
    const query = new PgDialect().sqlToQuery(getViewConfig(vwTbCompanies).query);
    expect(query.sql).toBe(
      'select "id", "name", "created_at", "deleted_at" from "tb_companies" where "tb_companies"."deleted_at" is null',
    );
    expect(query.params).toEqual([]);
  });

  it('defines creation and deletion timestamps on companies', () => {
    const columns = getTableConfig(companies).columns;
    const createdAt = columns.find((column) => column.name === 'created_at');
    const deletedAt = columns.find((column) => column.name === 'deleted_at');

    expect(createdAt.notNull).toBe(true);
    expect(createdAt.hasDefault).toBe(true);
    expect(deletedAt.notNull).toBe(false);
  });

  it.each([
    ['companies', vwTbCompaniesAll, 'created_at', 'deleted_at'],
    ['companies users', vwTbCompaniesUsersAll, 'company_created_at', 'company_deleted_at'],
    ['companies users menus', vwTbCompaniesUsersMenusAll, 'company_created_at', 'company_deleted_at'],
    ['people', vwTbPeopleAll, 'company_created_at', 'company_deleted_at'],
    ['vehicles', vwTbVehiclesAll, 'company_created_at', 'company_deleted_at'],
  ])('exposes company timestamps in the %s view', (_name, view, created, deleted) => {
    const query = new PgDialect().sqlToQuery(getViewConfig(view).query).sql;
    if (created !== 'created_at') {
      expect(query).toContain('"tb_companies"."created_at"');
      expect(query).toContain('"tb_companies"."deleted_at"');
      expect(query).toContain(`as "${created}"`);
      expect(query).toContain(`as "${deleted}"`);
    } else {
      expect(query).toContain('"created_at"');
      expect(query).toContain('"deleted_at"');
    }
  });
});
