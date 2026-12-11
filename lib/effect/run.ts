import { Cause, Effect, Exit } from 'effect';
import { DbError } from './errors';

/**
 * Runs an effect at a Promise boundary. Failures reject with the original typed
 * error (an Error subclass), defects with the thrown value, so existing callers
 * keep their try/catch behavior. `DbError` is unwrapped to the original driver
 * error so callers that inspect it (for example `code`) are unaffected.
 */
export async function runOrThrow<A, E>(effect: Effect.Effect<A, E>): Promise<A> {
  const exit = await Effect.runPromiseExit(effect);
  if (Exit.isSuccess(exit)) return exit.value;
  const error = Cause.squash(exit.cause);
  throw error instanceof DbError && error.cause instanceof Error ? error.cause : error;
}
