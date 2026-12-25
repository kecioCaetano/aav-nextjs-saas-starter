import { apiRoute } from '@/lib/api/response';
import { getPublicUser } from '@/lib/db/queries';

export async function GET() {
  return apiRoute(getPublicUser);
}
