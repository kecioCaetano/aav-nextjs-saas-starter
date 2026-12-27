import { apiRoute } from '@/lib/api/response';
import { RATE_LIMITS } from '@/lib/auth/rate-limit';
import { getTeamForUser } from '@/lib/db/queries';

export async function GET(): Promise<Response> {
  return apiRoute(RATE_LIMITS.readTeam, getTeamForUser);
}
