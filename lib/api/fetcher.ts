import type { ApiResponse } from './response';

/** SWR fetcher: returns the envelope's `data`, or throws its `error`. */
export async function apiFetcher<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const body = (await response.json()) as ApiResponse<T>;
  if (!body.success) throw new Error(body.error);
  return body.data;
}
