import { redirect } from 'next/navigation';
import { getUser } from '@/lib/db/queries';
import { DashboardShell } from './dashboard-shell';

type DashboardLayoutProps = { children: React.ReactNode };

/** `proxy.ts` only checks the cookie's signature; this also rejects revoked sessions and deleted accounts. */
export default async function DashboardLayout({ children }: DashboardLayoutProps) {
  if (!await getUser()) redirect('/sign-in');
  return <DashboardShell>{children}</DashboardShell>;
}
