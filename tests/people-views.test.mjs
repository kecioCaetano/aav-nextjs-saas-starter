import { getTableConfig, getViewConfig, PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  vwTbPeople,
  vwTbPeopleAll,
  vwTbPeopleAddresses,
  vwTbPeopleAddressesAll,
  vwTbPeopleTbOrders,
  vwTbPeopleTbOrdersAll,
  vwTbPeopleTbOrdersVehicles,
  vwTbPeopleTbOrdersVehiclesAll,
  vwTbQuotesTbOrders,
  vwTbQuotesTbOrdersAll,
  vwTbQuotesTbOrdersVehicles,
  vwTbQuotesTbOrdersVehiclesAll,
  orders,
  peopleRoles,
  people,
} from '@/lib/db/schema';

describe('people-related views', () => {
  it('does not link people to companies', () => {
    const config = getTableConfig(people);
    expect(config.columns.some((column) => column.name === 'company_id')).toBe(false);
    for (const view of [vwTbPeople, vwTbPeopleAll]) {
      const query = new PgDialect().sqlToQuery(getViewConfig(view).query).sql;
      expect(query).not.toContain('"tb_companies"');
    }
  });

  it('links orders to person-role IDs rather than person IDs', () => {
    const config = getTableConfig(orders);
    const foreignKey = config.foreignKeys.find((key) =>
      key.reference().columns[0].name === 'people_roles_id',
    );
    expect(config.columns.some((column) => column.name === 'people_id')).toBe(false);
    expect(foreignKey.reference().foreignTable).toBe(peopleRoles);
  });

  it.each([
    vwTbPeopleTbOrders,
    vwTbPeopleTbOrdersAll,
    vwTbPeopleTbOrdersVehicles,
    vwTbPeopleTbOrdersVehiclesAll,
    vwTbQuotesTbOrders,
    vwTbQuotesTbOrdersAll,
    vwTbQuotesTbOrdersVehicles,
    vwTbQuotesTbOrdersVehiclesAll,
  ])('resolves order people through person roles', (view) => {
    const query = new PgDialect().sqlToQuery(getViewConfig(view).query).sql;
    expect(query).toContain('"tb_orders"."people_roles_id"');
    expect(query).toContain('"tb_people_roles"');
    expect(query).not.toContain('"tb_orders"."people_id"');
  });

  it.each([
    vwTbPeople,
    vwTbPeopleAll,
    vwTbPeopleAddresses,
    vwTbPeopleAddressesAll,
    vwTbPeopleTbOrders,
    vwTbPeopleTbOrdersAll,
    vwTbPeopleTbOrdersVehicles,
    vwTbPeopleTbOrdersVehiclesAll,
    vwTbQuotesTbOrders,
    vwTbQuotesTbOrdersAll,
  ])('exposes people fields without zipcode or password hashes', (view) => {
    const query = new PgDialect().sqlToQuery(getViewConfig(view).query).sql;
    expect(query).toContain('"url_photo"');
    expect(query).toContain('"ssn"');
    expect(query).toContain('"birth_date"');
    expect(query).not.toContain('"zipcode"');
    expect(query).not.toContain('"password_hash"');
    expect(query).not.toContain('"tb_people"."company_id"');
  });
});
