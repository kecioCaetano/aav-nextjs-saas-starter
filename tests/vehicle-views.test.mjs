import { getTableConfig, getViewConfig, PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  peopleRoles,
  vehicles,
  vwTbVehicles,
  vwTbVehiclesAll,
  vwTbVehicleConditions,
  vwTbVehicleConditionsAll,
  vwTbQuotesTbOrdersVehicles,
  vwTbQuotesTbOrdersVehiclesAll,
  vwTbPeopleTbOrdersVehicles,
  vwTbPeopleTbOrdersVehiclesAll,
} from '@/lib/db/schema';

describe('vehicle person-role relationship', () => {
  it.each([vwTbVehicles, vwTbVehiclesAll])('joins vehicles to their person through the assigned role', (view) => {
    const query = new PgDialect().sqlToQuery(getViewConfig(view).query).sql;
    expect(query).toContain(
      'inner join "tb_people_roles" on "tb_vehicles"."people_roles_id" = "tb_people_roles"."id"',
    );
    expect(query).toContain(
      'inner join "tb_people" on "tb_people_roles"."people_id" = "tb_people"."id"',
    );
  });

  it('filters deleted vehicles only in the active view', () => {
    const dialect = new PgDialect();
    const active = dialect.sqlToQuery(getViewConfig(vwTbVehicles).query).sql;
    const all = dialect.sqlToQuery(getViewConfig(vwTbVehiclesAll).query).sql;
    expect(active).toBe(`${all} where "tb_vehicles"."deleted_at" is null`);
  });

  it('references person roles instead of companies', () => {
    const config = getTableConfig(vehicles);
    const foreignKey = config.foreignKeys.find((key) =>
      key.reference().columns[0].name === 'people_roles_id',
    );
    expect(config.columns.some((column) => column.name === 'company_id')).toBe(false);
    expect(foreignKey.reference().foreignTable).toBe(peopleRoles);
  });

  it.each([
    vwTbVehicles,
    vwTbVehiclesAll,
    vwTbVehicleConditions,
    vwTbVehicleConditionsAll,
    vwTbQuotesTbOrdersVehicles,
    vwTbQuotesTbOrdersVehiclesAll,
    vwTbPeopleTbOrdersVehicles,
    vwTbPeopleTbOrdersVehiclesAll,
  ])('exposes the vehicle person-role ID', (view) => {
    const query = new PgDialect().sqlToQuery(getViewConfig(view).query).sql;
    expect(query).toContain('"people_roles_id"');
    expect(query).not.toContain('"tb_vehicles"."company_id"');
    expect(query).not.toContain('"tb_companies"');
  });
});
