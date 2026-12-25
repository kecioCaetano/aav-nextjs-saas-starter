import { Effect, Layer } from 'effect';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth/session';
import { db } from '@/lib/db/drizzle';
import { makeRepositories } from '@/lib/db/repositories';
import { DbError, InvalidSessionError } from './errors';
import { Db, Repositories, SessionStore } from './services';

const messageOf = (cause: unknown, fallback: string) =>
  cause instanceof Error ? cause.message : fallback;

const toDbError = (cause: unknown) =>
  new DbError({ message: messageOf(cause, 'Database error'), cause });

export const DbLive = Layer.succeed(
  Db,
  Db.of({
    use: (f) =>
      Effect.tryPromise({ try: () => Promise.resolve(f(db)), catch: toDbError }),
    transaction: (f) =>
      Effect.tryPromise({ try: () => db.transaction((tx) => f(tx)), catch: toDbError })
  })
);

export const RepositoriesLive = Layer.succeed(
  Repositories,
  Repositories.of({
    use: (f) =>
      Effect.tryPromise({ try: () => Promise.resolve(f(makeRepositories(db))), catch: toDbError }),
    transaction: (f) =>
      Effect.tryPromise({
        try: () => db.transaction((tx) => f(makeRepositories(tx))),
        catch: toDbError
      })
  })
);

export const SessionStoreLive = Layer.succeed(
  SessionStore,
  SessionStore.of({
    readToken: Effect.promise(async () => (await cookies()).get('session')?.value),
    verify: (token) =>
      Effect.tryPromise({
        try: () => verifyToken(token),
        catch: (cause) =>
          cause instanceof InvalidSessionError
            ? cause
            : new InvalidSessionError({ message: messageOf(cause, 'Invalid session'), cause })
      })
  })
);

export const AuthLive = Layer.mergeAll(DbLive, RepositoriesLive, SessionStoreLive);
