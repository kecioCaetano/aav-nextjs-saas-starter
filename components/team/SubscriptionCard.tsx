import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { TeamDataWithMembers } from '@/lib/db/schema';

type SubscriptionCardProps = {
  teamData?: TeamDataWithMembers | null;
  portalAction: (formData: FormData) => Promise<void>;
};

function statusKey(status?: string | null) {
  if (status === 'active') return 'billedMonthly';
  if (status === 'trialing') return 'trialPeriod';
  return 'noSubscription';
}

export function SubscriptionCard({ teamData, portalAction }: SubscriptionCardProps) {
  const t = useTranslations('Team');

  return (
    <Card tone="plate" className="mb-10">
      <CardHeader>
        <CardTitle>{t('subscription')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center">
          <div className="mb-4 sm:mb-0">
            <p className="font-display text-3xl font-semibold">
              {t('currentPlan', { plan: teamData?.planName || t('free') })}
            </p>
            <p className="text-sm text-plate-muted">
              {t(statusKey(teamData?.subscriptionStatus))}
            </p>
          </div>
          {!!teamData?.isLeader && (
            <form action={portalAction}>
              <Button type="submit" variant="outline">
                {t('manageSubscription')}
              </Button>
            </form>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
