import { readFile } from 'node:fs/promises';

/**
 * Applies the journalled migrations to `schema`.
 * @param {import('postgres').Sql} client
 * @param {string} schema
 * @param {string} [through] Last migration tag to apply.
 */
export async function migrateSchema(client, schema, through) {
  if (!/^[a-zA-Z0-9_]+$/.test(schema)) throw new Error('Invalid test schema name');
  const directory = new URL('../lib/db/migrations/', import.meta.url);
  const journal = JSON.parse(await readFile(new URL('meta/_journal.json', directory), 'utf8'));

  await client.begin(async (tx) => {
    await tx`SET LOCAL search_path TO ${tx(schema)}`;
    for (const { tag } of journal.entries) {
      const migration = await readFile(new URL(`${tag}.sql`, directory), 'utf8');
      for (const statement of migration.split('--> statement-breakpoint')) {
        if (statement.trim()) {
          await tx.unsafe(statement.replaceAll('"public".', `"${schema}".`));
        }
      }
      if (tag === through) break;
    }
  });
}
