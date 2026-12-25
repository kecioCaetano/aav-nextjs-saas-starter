import { apiRoute } from '@/lib/api/response';
import { getTeamForUser } from '@/lib/db/queries';

export async function GET() {
  return apiRoute(getTeamForUser);
}
