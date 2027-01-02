import { DashboardHome } from '@/components/dashboard/DashboardHome';
import { getActivityLogs, getTeamForUser, getUser } from '@/lib/db/queries';
import { customerPortalAction } from '@/lib/payments/actions';

export default async function DashboardHomePage() {
  const [user, team, logs] = await Promise.all([getUser(), getTeamForUser(), getActivityLogs()]);
  return <DashboardHome name={user?.name ?? null} team={team} logs={logs} portalAction={customerPortalAction} />;
}
