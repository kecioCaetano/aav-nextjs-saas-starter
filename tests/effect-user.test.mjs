import { describe, expect, it, vi } from 'vitest';
import { Effect, Layer } from 'effect';

vi.mock('next/headers', () => ({ cookies: vi.fn() }));
vi.mock('@/lib/db/drizzle', () => ({ db: {} }));

import { getTeamForUserEffect, getUserEffect } from '../lib/db/queries';
import { DbError, InvalidSessionError } from '../lib/effect/errors';
import { Repositories, SessionStore } from '../lib/effect/services';

const session = { identity: 'people-role', user: { id: 5 }, version: 1, startedAt: 1, expires: '2099-01-01T00:00:00.000Z' };

const layers = ({ token = 'tok', verify, rows = [] } = {}) =>
  Layer.mergeAll(
    Layer.succeed(SessionStore, {
      readToken: Effect.succeed(token),
      verify: verify ?? (() => Effect.succeed(session))
    }),
    Layer.succeed(Repositories, { use: () => Effect.succeed(rows[0]) })
  );

const run = (provided) => Effect.runPromise(getUserEffect.pipe(Effect.provide(provided)));

describe('getUserEffect with test layers', () => {
  it('returns the account when the session and row are valid', async () => {
    const row = { id: 5, personId: 1, name: 'A', email: 'a@example.test', passwordHash: 'h', sessionVersion: 1 };
    await expect(run(layers({ rows: [row] }))).resolves.toEqual(row);
  });

  it('returns null without a token, expired payload or password hash', async () => {
    await expect(run(layers({ token: undefined }))).resolves.toBeNull();
    await expect(run(layers({
      verify: () => Effect.succeed({ ...session, expires: '2000-01-01' })
    }))).resolves.toBeNull();
    await expect(run(layers({ rows: [{ id: 5, personId: 1, passwordHash: null, sessionVersion: 1 }] }))).resolves.toBeNull();
  });

  it('fails with typed session and database errors', async () => {
    const invalid = layers({ verify: () => Effect.fail(new InvalidSessionError({ message: 'bad' })) });
    const exit1 = await Effect.runPromise(getUserEffect.pipe(Effect.flip, Effect.provide(invalid)));
    expect(exit1._tag).toBe('InvalidSessionError');

    const brokenDb = Layer.mergeAll(
      Layer.succeed(SessionStore, { readToken: Effect.succeed('tok'), verify: () => Effect.succeed(session) }),
      Layer.succeed(Repositories, { use: () => Effect.fail(new DbError({ message: 'down' })) })
    );
    const exit2 = await Effect.runPromise(getUserEffect.pipe(Effect.flip, Effect.provide(brokenDb)));
    expect(exit2._tag).toBe('DbError');
  });
});

describe('getTeamForUserEffect', () => {
  it('starts the team and Leader queries before either resolves', async () => {
    const started = [];
    const pending = (name) => () => {
      started.push(name);
      return new Promise(() => {});
    };
    const repos = {
      account: {
        findSessionUser: async () => ({ id: 5, personId: 1, passwordHash: 'h', sessionVersion: 1 }),
        hasLeaderRole: pending('leader')
      },
      team: { findForMember: pending('team') }
    };
    const provided = Layer.mergeAll(
      Layer.succeed(SessionStore, { readToken: Effect.succeed('tok'), verify: () => Effect.succeed(session) }),
      Layer.succeed(Repositories, { use: (query) => Effect.promise(() => query(repos)) })
    );

    Effect.runPromise(getTeamForUserEffect.pipe(Effect.provide(provided)));

    await vi.waitFor(() => expect(started).toEqual(['team', 'leader']));
  });
});
