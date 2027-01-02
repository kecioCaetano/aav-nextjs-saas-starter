import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { ActivityList } from '@/components/activity/ActivityList';
import type { ActivityLog } from '@/components/activity/ActivityList';
import { SubscriptionCard } from '@/components/team/SubscriptionCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { TeamDataWithMembers } from '@/lib/db/schema';

const RECENT_ACTIVITY_COUNT = 5;

type HomeLinkProps = { href: string; label: string };

function HomeLink({ href, label }: HomeLinkProps) {
  return (
    <Button asChild variant="outline">
      <Link href={href}>
        {label}
        <ArrowRight />
      </Link>
    </Button>
  );
}

type MembersSummaryProps = { team: TeamDataWithMembers | null };

function MembersSummary({ team }: MembersSummaryProps) {
  const t = useTranslations('Home');
  const count = team?.teamMembers.length ?? 0;
  return (
    <Card className="xl:flex">
      <CardHeader>
        <CardTitle>{t('members')}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col items-start justify-between gap-6">
        <p className="font-display text-8xl leading-none font-semibold tabular-nums text-heading">{count}</p>
        <HomeLink href="/dashboard/team" label={t(team?.isLeader ? 'manageTeam' : 'viewTeam')} />
      </CardContent>
    </Card>
  );
}

type RecentActivityProps = { logs: ActivityLog[] };

function RecentActivity({ logs }: RecentActivityProps) {
  const t = useTranslations('Home');
  const activity = useTranslations('Activity');
  const locale = useLocale();
  return (
    <Card className="xl:flex">
      <CardHeader>
        <CardTitle>{activity('recent')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <ActivityList logs={logs.slice(0, RECENT_ACTIVITY_COUNT)} locale={locale} t={activity} />
        <HomeLink href="/dashboard/activity" label={t('viewActivity')} />
      </CardContent>
    </Card>
  );
}

type DashboardHomeProps = {
  name: string | null;
  team: TeamDataWithMembers | null;
  logs: ActivityLog[];
  portalAction: (formData: FormData) => Promise<void>;
};

export function DashboardHome({ name, team, logs, portalAction }: DashboardHomeProps) {
  const t = useTranslations('Home');
  return (
    <section className="flex-1 p-4 lg:p-8">
      <h1 className="title-page mb-6 break-words lg:mb-8">
        {name ? t('greeting', { name }) : t('greetingWithoutName')}
      </h1>
      <SubscriptionCard teamData={team} portalAction={portalAction} />
      <div className="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
        <MembersSummary team={team} />
        <RecentActivity logs={logs} />
      </div>
    </section>
  );
}
