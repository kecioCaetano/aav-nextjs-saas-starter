import 'server-only';
import { Effect, Layer } from 'effect';
import { DrizzleQueryError } from 'drizzle-orm/errors';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth/session';
import { db } from '@/lib/db/drizzle';
import { makeRepositories } from '@/lib/db/repositories';
import { DbError, InvalidSessionError } from './errors';
import { Repositories, SessionStore } from './services';

const messageOf = (cause: unknown, fallback: string) =>
  cause instanceof Error ? cause.message : fallback;

/** Drizzle's wrapper puts the query parameters in its message; keep only the driver error. */
const driverError = (error: unknown) =>
  error instanceof DrizzleQueryError ? error.cause : error;

const toDbError = (error: unknown) => {
  const cause = driverError(error);
  return new DbError({ message: messageOf(cause, 'Database error'), cause });
};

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

export const AuthLive = Layer.mergeAll(RepositoriesLive, SessionStoreLive);
