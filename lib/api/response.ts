import { unstable_rethrow } from 'next/navigation';
import { logError } from '@/lib/log';

export type ApiResponse<T> =
  | { success: true; data: T; error?: never }
  | { success: false; data?: never; error: string };

export function apiSuccess<T>(data: T): Response {
  return Response.json({ success: true, data } satisfies ApiResponse<T>);
}

export function apiError(error: string, status: number): Response {
  return Response.json({ success: false, error } satisfies ApiResponse<never>, { status });
}

/** Answers with `load`'s result; failures are logged and reported without details. */
export async function apiRoute<T>(load: () => Promise<T>): Promise<Response> {
  try {
    return apiSuccess(await load());
  } catch (error) {
    // Next signals dynamic rendering and redirects by throwing; those must pass through.
    unstable_rethrow(error);
    logError('API request failed:', error);
    return apiError('Request failed.', 500);
  }
}
