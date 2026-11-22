import { getViewConfig, PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  vwTbSystems,
  vwTbSystemsAll,
  vwTbSystemsRoles,
  vwTbSystemsRolesAll,
} from '@/lib/db/schema';

describe('system views', () => {
  it('exposes all system columns and filters deleted systems only in the active view', () => {
    const dialect = new PgDialect();
    const all = dialect.sqlToQuery(getViewConfig(vwTbSystemsAll).query);
    const active = dialect.sqlToQuery(getViewConfig(vwTbSystems).query);

    expect(all.sql).toBe(
      'select "id", "name", "description", "created_at", "deleted_at" from "tb_systems"',
    );
    expect(active.sql).toBe(`${all.sql} where "tb_systems"."deleted_at" is null`);
    expect(active.params).toEqual([]);
  });

  it('joins roles to systems and filters only deleted roles in the active view', () => {
    const dialect = new PgDialect();
    const all = dialect.sqlToQuery(getViewConfig(vwTbSystemsRolesAll).query);
    const active = dialect.sqlToQuery(getViewConfig(vwTbSystemsRoles).query);

    expect(all.sql).toContain(
      'from "tb_systems" left join "tb_roles" on "tb_roles"."systems_id" = "tb_systems"."id"',
    );
    expect(active.sql).toBe(`${all.sql} where "tb_roles"."deleted_at" is null`);
    expect(active.params).toEqual([]);
  });
});
