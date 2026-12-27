import { unstable_rethrow } from 'next/navigation';
import { Effect } from 'effect';
import { enforceRateLimit, type RateLimitPolicy } from '@/lib/auth/rate-limit';
import { RepositoriesLive } from '@/lib/effect/auth-layers';
import { RateLimitedError } from '@/lib/effect/errors';
import { runOrThrow } from '@/lib/effect/run';
import { logError } from '@/lib/log';

export type ApiResponse<T> =
  | { success: true; data: T; error?: never }
  | { success: false; data?: never; error: string };

export function apiSuccess<T>(data: T): Response {
  return Response.json({ success: true, data } satisfies ApiResponse<T>);
}

export function apiError(error: string, status: number, headers?: HeadersInit): Response {
  return Response.json({ success: false, error } satisfies ApiResponse<never>, { status, headers });
}

/** Answers with `load`'s result, or 429 when `policy` refuses the client; failures are logged and reported without details. */
export async function apiRoute<T>(
  policy: RateLimitPolicy,
  load: () => Promise<T>
): Promise<Response> {
  try {
    await runOrThrow(enforceRateLimit(policy).pipe(Effect.provide(RepositoriesLive)));
    return apiSuccess(await load());
  } catch (error) {
    // Next signals dynamic rendering and redirects by throwing; those must pass through.
    unstable_rethrow(error);
    if (error instanceof RateLimitedError) {
      return apiError('Too many requests.', 429, { 'Retry-After': String(Math.ceil(error.retryAfterMs / 1000)) });
    }
    logError('API request failed:', error);
    return apiError('Request failed.', 500);
  }
}
