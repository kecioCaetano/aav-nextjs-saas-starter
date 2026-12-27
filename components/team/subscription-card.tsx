'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { TeamDataWithMembers } from '@/lib/db/schema';
import { customerPortalAction } from '@/lib/payments/actions';

type SubscriptionCardProps = { teamData?: TeamDataWithMembers | null };

export function SubscriptionCard({ teamData }: SubscriptionCardProps) {
  const t = useTranslations('Team');

  return (
    <Card className="mb-8">
      <CardHeader>
        <CardTitle>{t('subscription')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center">
            <div className="mb-4 sm:mb-0">
              <p className="font-medium">
                {t('currentPlan', { plan: teamData?.planName || t('free') })}
              </p>
              <p className="text-sm text-muted-foreground">
                {teamData?.subscriptionStatus === 'active'
                  ? t('billedMonthly')
                  : teamData?.subscriptionStatus === 'trialing'
                  ? t('trialPeriod')
                  : t('noSubscription')}
              </p>
            </div>
            {teamData?.isLeader && (
              <form action={customerPortalAction}>
                <Button type="submit" variant="outline">
                  {t('manageSubscription')}
                </Button>
              </form>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
