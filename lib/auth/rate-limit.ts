import 'server-only';
import { createHmac } from 'node:crypto';
import { Effect } from 'effect';
import { getClientNetwork } from '@/lib/auth/client-ip';
import { RateLimitedError, type DbError } from '@/lib/effect/errors';
import { Repositories } from '@/lib/effect/services';
import { requireEnv } from '@/lib/env';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

type Scope = 'ip' | 'ip+email' | 'email' | 'user';
type Rule = { by: Scope; limit: number; windowMs: number };

/** Rules are checked in order, and a refused request does not count towards the later ones. */
export type RateLimitPolicy = { name: string; rules: readonly Rule[] };

const accountChange = (name: string): RateLimitPolicy =>
  ({ name, rules: [{ by: 'user', limit: 10, windowMs: 15 * MINUTE_MS }] });
const teamChange = (name: string): RateLimitPolicy =>
  ({ name, rules: [{ by: 'user', limit: 30, windowMs: HOUR_MS }] });
const billing = (name: string): RateLimitPolicy =>
  ({ name, rules: [{ by: 'user', limit: 20, windowMs: HOUR_MS }] });
const perClient = (name: string, limit: number, windowMs: number): RateLimitPolicy =>
  ({ name, rules: [{ by: 'ip', limit, windowMs }] });

export const RATE_LIMITS = {
  signIn: {
    name: 'sign-in',
    rules: [
      { by: 'ip', limit: 50, windowMs: 15 * MINUTE_MS },
      { by: 'ip+email', limit: 10, windowMs: 15 * MINUTE_MS },
      // Loose on purpose: a strict limit would let anyone lock a user out.
      { by: 'email', limit: 100, windowMs: HOUR_MS }
    ]
  },
  signUp: perClient('sign-up', 10, HOUR_MS),
  completeSignUp: perClient('complete-sign-up', 20, HOUR_MS),
  signOut: perClient('sign-out', 60, MINUTE_MS),
  updatePassword: accountChange('update-password'),
  deleteAccount: accountChange('delete-account'),
  updateAccount: accountChange('update-account'),
  inviteTeamMember: teamChange('invite-team-member'),
  removeTeamMember: teamChange('remove-team-member'),
  checkout: billing('checkout'),
  customerPortal: billing('customer-portal'),
  checkoutReturn: billing('checkout-return'),
  setLocale: perClient('set-locale', 60, MINUTE_MS),
  setFontScale: perClient('set-font-scale', 60, MINUTE_MS),
  readUser: perClient('read-user', 120, MINUTE_MS),
  readTeam: perClient('read-team', 120, MINUTE_MS),
  /** Counts only failed signatures; refusing a valid event would lose a billing update. */
  webhookFailure: perClient('webhook-failure', 30, MINUTE_MS)
} satisfies Record<string, RateLimitPolicy>;

export type RateLimitSubject = { email?: string; userId?: number };

function identifierFor(by: Scope, { email, userId }: RateLimitSubject, network: string | null) {
  switch (by) {
    case 'ip': return network;
    case 'email': return email ?? null;
    case 'ip+email': return network && email ? `${network}|${email}` : null;
    case 'user': return userId === undefined ? null : String(userId);
  }
}

/** Keyed hash, so the table holds no addresses that could be read or guessed back. */
const keyFor = (policy: RateLimitPolicy, by: Scope, identifier: string) =>
  createHmac('sha256', requireEnv('AUTH_SECRET')).update(`${policy.name}|${by}|${identifier}`).digest('hex');

/**
 * Counts this request and fails with `RateLimitedError` once a rule is exceeded. A rule whose
 * identifier is unknown is skipped, so unidentified clients never share one limit.
 */
export const enforceRateLimit = (
  policy: RateLimitPolicy,
  subject: RateLimitSubject = {}
): Effect.Effect<void, DbError | RateLimitedError, Repositories> =>
  Effect.gen(function* () {
    const repositories = yield* Repositories;
    const network = yield* Effect.promise(getClientNetwork);
    const now = new Date();

    for (const { by, limit, windowMs } of policy.rules) {
      const identifier = identifierFor(by, subject, network);
      if (identifier === null) continue;

      const { count, expiresAt } = yield* repositories.use(({ rateLimit }) =>
        rateLimit.hit(keyFor(policy, by, identifier), now, windowMs)
      );
      if (count === 1) yield* repositories.use(({ rateLimit }) => rateLimit.deleteExpired(now));
      if (count > limit) {
        return yield* new RateLimitedError({
          message: 'Too many requests',
          retryAfterMs: Math.max(expiresAt.getTime() - now.getTime(), 0)
        });
      }
    }
  });

/** `enforceRateLimit` as a yes/no answer, for code that refuses in its own way. */
export const isRateLimited = (
  policy: RateLimitPolicy,
  subject?: RateLimitSubject
): Effect.Effect<boolean, DbError, Repositories> =>
  enforceRateLimit(policy, subject).pipe(
    Effect.as(false),
    Effect.catchTag('RateLimitedError', () => Effect.succeed(true))
  );
