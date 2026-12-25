import { Context, Effect } from 'effect';
import type Stripe from 'stripe';
import type { db } from '@/lib/db/drizzle';
import type { RepositorySet } from '@/lib/db/repositories';
import type { SessionData } from '@/lib/auth/session';
import type { DbError, EmailError, InvalidSessionError, StripeError } from './errors';

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
};

export class Email extends Context.Service<
  Email,
  { readonly send: (message: EmailMessage) => Effect.Effect<void, EmailError> }
>()('aav/effect/Email') {}

type Database = typeof db;
export type DbTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export class Db extends Context.Service<
  Db,
  {
    /** Runs a query; driver failures become `DbError` (original error in `cause`). */
    readonly use: <A>(f: (database: Database) => PromiseLike<A>) => Effect.Effect<A, DbError>;
    /** Runs `f` in a transaction; it commits on resolve and rolls back on throw. */
    readonly transaction: <A>(f: (tx: DbTransaction) => Promise<A>) => Effect.Effect<A, DbError>;
  }
>()('aav/effect/Db') {}

export class Repositories extends Context.Service<
  Repositories,
  {
    /** Runs a repository call; driver failures become `DbError` (original error in `cause`). */
    readonly use: <A>(f: (repositories: RepositorySet) => PromiseLike<A>) => Effect.Effect<A, DbError>;
    /** Runs `f` in a transaction; it commits on resolve and rolls back on throw. */
    readonly transaction: <A>(f: (repositories: RepositorySet) => Promise<A>) => Effect.Effect<A, DbError>;
  }
>()('aav/effect/Repositories') {}

export class SessionStore extends Context.Service<
  SessionStore,
  {
    readonly readToken: Effect.Effect<string | undefined>;
    readonly verify: (token: string) => Effect.Effect<SessionData, InvalidSessionError>;
  }
>()('aav/effect/SessionStore') {}

export class StripeClient extends Context.Service<
  StripeClient,
  {
    /** Runs a Stripe call; failures become `StripeError` (original error in `cause`). */
    readonly use: <A>(f: (client: Stripe) => PromiseLike<A>) => Effect.Effect<A, StripeError>;
  }
>()('aav/effect/StripeClient') {}
