import { Cause, Effect, Exit } from 'effect';

/**
 * Runs an effect at a Promise boundary. Failures reject with the original typed
 * error (an Error subclass), defects with the thrown value, so existing callers
 * keep their try/catch behavior.
 */
export async function runOrThrow<A, E>(effect: Effect.Effect<A, E>): Promise<A> {
  const exit = await Effect.runPromiseExit(effect);
  if (Exit.isSuccess(exit)) return exit.value;
  throw Cause.squash(exit.cause);
}
