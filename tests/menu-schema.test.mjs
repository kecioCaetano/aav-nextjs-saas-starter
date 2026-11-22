import { getTableConfig, PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { menus, systems } from '@/lib/db/schema';

describe('menu timestamps', () => {
  it('optionally links a menu to a system', () => {
    const config = getTableConfig(menus);
    const column = config.columns.find((item) => item.name === 'systems_id');
    const foreignKey = config.foreignKeys.find((key) =>
      key.reference().columns[0].name === 'systems_id',
    );
    expect(column.notNull).toBe(false);
    expect(foreignKey.reference().foreignTable).toBe(systems);
    expect(foreignKey.reference().foreignColumns[0].name).toBe('id');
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

  it('defines creation and deletion timestamps on menus', () => {
    const columns = getTableConfig(menus).columns;
    const createdAt = columns.find((column) => column.name === 'created_at');
    const deletedAt = columns.find((column) => column.name === 'deleted_at');

    expect(createdAt.notNull).toBe(true);
    expect(new PgDialect().sqlToQuery(createdAt.default).sql).toBe('now()');
    expect(deletedAt.notNull).toBe(false);
    expect(deletedAt.hasDefault).toBe(false);
  });
});
