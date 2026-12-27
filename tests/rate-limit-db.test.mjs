import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { makeRepositories } from '../lib/db/repositories';
import { rateLimits } from '../lib/db/schema';
import { migrateSchema } from './migrate-schema.mjs';

const databaseUrl = process.env.TEST_DATABASE_URL;
const WINDOW_MS = 60_000;

describe.skipIf(!databaseUrl)('rate limit counters with PostgreSQL', () => {
  const schemaName = `vitest_${randomUUID().replaceAll('-', '')}`;
  let client;
  let db;
  let rateLimit;

  beforeAll(async () => {
    client = postgres(databaseUrl, { max: 10, connection: { search_path: schemaName }, onnotice: () => {} });
    await client`CREATE SCHEMA ${client(schemaName)}`;
    await migrateSchema(client, schemaName);
    db = drizzle(client);
    ({ rateLimit } = makeRepositories(db));
  });

  afterAll(async () => {
    try {
      await client`DROP SCHEMA IF EXISTS ${client(schemaName)} CASCADE`;
    } finally {
      await client.end();
    }
  });

  it('gives every parallel request its own count', async () => {
    const now = new Date();
    const windows = await Promise.all(Array.from({ length: 40 }, () => rateLimit.hit('parallel', now, WINDOW_MS)));
    expect(windows.map(({ count }) => count).sort((a, b) => a - b))
      .toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
  });

  it('keeps the window end while counting and starts over once it has passed', async () => {
    const start = new Date('2030-01-01T00:00:00Z');
    const later = (ms) => new Date(start.getTime() + ms);
    expect(await rateLimit.hit('window', start, WINDOW_MS)).toEqual({ count: 1, expiresAt: later(WINDOW_MS) });
    expect(await rateLimit.hit('window', later(30_000), WINDOW_MS)).toEqual({ count: 2, expiresAt: later(WINDOW_MS) });
    expect(await rateLimit.hit('window', later(WINDOW_MS), WINDOW_MS))
      .toEqual({ count: 1, expiresAt: later(2 * WINDOW_MS) });
  });

  it('purges only expired windows, also when purges overlap', async () => {
    await db.delete(rateLimits);
    const now = new Date();
    const past = new Date(now.getTime() - 2 * WINDOW_MS);
    await Promise.all(Array.from({ length: 50 }, (_, i) => rateLimit.hit(`old-${i}`, past, WINDOW_MS)));
    await rateLimit.hit('current', now, WINDOW_MS);
    await Promise.all(Array.from({ length: 8 }, () => rateLimit.deleteExpired(now)));
    await rateLimit.deleteExpired(now);
    expect((await db.select().from(rateLimits)).map(({ key }) => key)).toEqual(['current']);
  });
});
