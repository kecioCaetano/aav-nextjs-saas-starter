import { Cause, Effect, Exit } from 'effect';
import { DbError, StripeError } from './errors';

/**
 * Runs an effect at a Promise boundary. Failures reject with the original typed
 * error (an Error subclass), defects with the thrown value, so existing callers
 * keep their try/catch behavior. `DbError` and `StripeError` are unwrapped to the original
 * driver/SDK error so callers that inspect it (for example `code`) are unaffected.
 */
export async function runOrThrow<A, E>(effect: Effect.Effect<A, E>): Promise<A> {
  const exit = await Effect.runPromiseExit(effect);
  if (Exit.isSuccess(exit)) return exit.value;
  const error = Cause.squash(exit.cause);
  const wrapper = error instanceof DbError || error instanceof StripeError;
  throw wrapper && error.cause instanceof Error ? error.cause : error;
}
