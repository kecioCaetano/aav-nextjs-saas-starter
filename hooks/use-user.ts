import useSWR from 'swr';
import type { SWRResponse } from 'swr';
import { apiFetcher } from '@/lib/api/fetcher';
import type { PublicUser } from '@/lib/db/schema';

/** The signed-in user; null when signed out. */
export function useUser(): SWRResponse<PublicUser | null, Error> {
  return useSWR<PublicUser | null, Error>('/api/user', apiFetcher);
}
