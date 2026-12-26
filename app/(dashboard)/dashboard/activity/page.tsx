import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ActivityList } from '@/components/activity/activity-list';
import { getActivityLogs } from '@/lib/db/queries';
import { getLocale, getTranslations } from 'next-intl/server';

export default async function ActivityPage() {
  const [logs, t, locale] = await Promise.all([
    getActivityLogs(),
    getTranslations('Activity'),
    getLocale()
  ]);

  return (
    <section className="flex-1 p-4 lg:p-8">
      <h1 className="text-lg lg:text-2xl font-medium text-heading mb-6">
        {t('title')}
      </h1>
      <Card>
        <CardHeader>
          <CardTitle>{t('recent')}</CardTitle>
        </CardHeader>
        <CardContent>
          <ActivityList logs={logs} locale={locale} t={t} />
        </CardContent>
      </Card>
    </section>
  );
}
