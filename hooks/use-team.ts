import useSWR from 'swr';
import type { SWRResponse } from 'swr';
import { apiFetcher } from '@/lib/api/fetcher';
import type { TeamDataWithMembers } from '@/lib/db/schema';

/** The signed-in user's team; null when signed out or without a team. */
export function useTeam(): SWRResponse<TeamDataWithMembers | null, Error> {
  return useSWR<TeamDataWithMembers | null, Error>('/api/team', apiFetcher);
}
