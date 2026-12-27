import { z } from 'zod';
import { Effect } from 'effect';
import type { TeamDataWithMembers, User } from '@/lib/db/schema';
import { getTeamForUserEffect, getUserEffect } from '@/lib/db/queries';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { enforceRateLimit, type RateLimitPolicy } from '@/lib/auth/rate-limit';
import { AuthLive } from '@/lib/effect/auth-layers';
import { RateLimitedError, TeamNotFoundError, UnauthenticatedError, ValidationError } from '@/lib/effect/errors';
import { runOrThrow } from '@/lib/effect/run';

export type ActionState = {
  error?: string;
  success?: string;
  email?: string;
};

/** A form action for `useActionState`; invalid input yields `{ error }`. */
type FormAction<T> = (prevState: ActionState, formData: FormData) => Promise<T | { error: string }>;

type ValidatedActionFunction<S extends z.ZodTypeAny, T> = (
  data: z.infer<S>,
  formData: FormData
) => Promise<T>;

/** Parses form data with `schema`; fails with the first issue as a `ValidationError`. */
export const parseFormEffect = <S extends z.ZodTypeAny>(
  schema: S,
  formData: FormData
): Effect.Effect<z.infer<S>, ValidationError> =>
  Effect.suspend(() => {
    const result = schema.safeParse(Object.fromEntries(formData));
    return result.success
      ? Effect.succeed(result.data as z.infer<S>)
      : Effect.fail(new ValidationError({ message: 'Invalid form data', issue: result.error.errors[0] }));
  });

/** The signed-in user, or `UnauthenticatedError`. */
export const requireUserEffect = getUserEffect.pipe(
  Effect.flatMap((user) =>
    user ? Effect.succeed(user) : Effect.fail(new UnauthenticatedError({ message: 'User is not authenticated' }))
  )
);

/** The signed-in user's team, or `TeamNotFoundError`. */
export const requireTeamEffect = getTeamForUserEffect.pipe(
  Effect.flatMap((team) =>
    team ? Effect.succeed(team) : Effect.fail(new TeamNotFoundError({ message: 'Team not found' }))
  )
);

const translateValidationError = (issue: z.ZodIssue) =>
  Effect.promise(() => getTranslations('Validation')).pipe(
    Effect.map((t) => {
      if (issue.code === 'too_small' && typeof issue.minimum === 'number') {
        return t('tooShort', { count: issue.minimum });
      }
      if (issue.code === 'too_big' && typeof issue.maximum === 'number') {
        return t('tooLong', { count: issue.maximum });
      }
      if (issue.code === 'invalid_string' && issue.validation === 'email') {
        return t('email');
      }
      return t('invalid');
    })
  );

/** Turns a `ValidationError` into the form's `{ error }` state. */
const validationState = (error: ValidationError) =>
  translateValidationError(error.issue).pipe(Effect.map((message) => ({ state: { error: message } })));

const MINUTE_MS = 60 * 1000;

/** Turns a `RateLimitedError` into the form's `{ error }` state. */
const rateLimitState = (error: RateLimitedError) =>
  Effect.promise(() => getTranslations('Validation')).pipe(
    Effect.map((t) => ({
      state: { error: t('rateLimited', { count: Math.max(Math.ceil(error.retryAfterMs / MINUTE_MS), 1) }) }
    }))
  );

const emailIn = (data: unknown) =>
  typeof data === 'object' && data !== null && 'email' in data && typeof data.email === 'string'
    ? data.email
    : undefined;

export function validatedAction<S extends z.ZodTypeAny, T>(
  policy: RateLimitPolicy,
  schema: S,
  action: ValidatedActionFunction<S, T>
): FormAction<T> {
  return async (prevState: ActionState, formData: FormData) => {
    const outcome = await runOrThrow(
      Effect.gen(function* () {
        const data = yield* parseFormEffect(schema, formData);
        yield* enforceRateLimit(policy, { email: emailIn(data) });
        return { data };
      }).pipe(
        Effect.catchTag('ValidationError', validationState),
        Effect.catchTag('RateLimitedError', rateLimitState),
        Effect.provide(AuthLive)
      )
    );
    if ('state' in outcome) return outcome.state;

    return action(outcome.data, formData);
  };
}

type ValidatedActionWithUserFunction<S extends z.ZodTypeAny, T> = (
  data: z.infer<S>,
  formData: FormData,
  user: User
) => Promise<T>;

export function validatedActionWithUser<S extends z.ZodTypeAny, T>(
  policy: RateLimitPolicy,
  schema: S,
  action: ValidatedActionWithUserFunction<S, T>
): FormAction<T> {
  return async (prevState: ActionState, formData: FormData) => {
    const outcome = await runOrThrow(
      Effect.gen(function* () {
        const user = yield* requireUserEffect;
        const data = yield* parseFormEffect(schema, formData);
        yield* enforceRateLimit(policy, { userId: user.id });
        return { data, user };
      }).pipe(
        Effect.catchTag('ValidationError', validationState),
        Effect.catchTag('RateLimitedError', rateLimitState),
        Effect.provide(AuthLive)
      )
    );
    if ('state' in outcome) return outcome.state;

    return action(outcome.data, formData, outcome.user);
  };
}

type ActionWithTeamFunction<T> = (
  formData: FormData,
  team: TeamDataWithMembers
) => Promise<T>;

export function withTeam<T>(policy: RateLimitPolicy, action: ActionWithTeamFunction<T>) {
  return async (formData: FormData): Promise<T> => {
    const outcome = await runOrThrow(
      Effect.gen(function* () {
        const user = yield* requireUserEffect;
        yield* enforceRateLimit(policy, { userId: user.id });
        return { team: yield* requireTeamEffect };
      }).pipe(
        Effect.catchTag('UnauthenticatedError', () => Effect.succeed({ redirectTo: '/sign-in' })),
        // These forms have no place to show a message.
        Effect.catchTag('RateLimitedError', () => Effect.succeed({ redirectTo: '/dashboard' })),
        Effect.provide(AuthLive)
      )
    );
    if ('redirectTo' in outcome) redirect(outcome.redirectTo);

    return action(formData, outcome.team);
  };
}
