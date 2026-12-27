import { expect, it, vi } from 'vitest';
import { Effect } from 'effect';
import { DrizzleQueryError } from 'drizzle-orm/errors';
import { Repositories } from '../lib/effect/services';
import { RepositoriesLive } from '../lib/effect/auth-layers';

vi.mock('next/headers', () => ({ cookies: vi.fn() }));
vi.mock('@/lib/db/drizzle', () => ({ db: {} }));

it('reports a failed query as the driver error, without the query parameters', async () => {
  const driver = Object.assign(new Error('duplicate key'), { code: '23505' });
  const failure = new DrizzleQueryError('insert into people', ['a@example.com'], driver);
  const error = await Effect.runPromise(
    Effect.flatMap(Repositories, (repositories) => repositories.use(() => Promise.reject(failure)))
      .pipe(Effect.flip, Effect.provide(RepositoriesLive))
  );
  expect(error.cause).toBe(driver);
  expect(error.message).toBe('duplicate key');
});
