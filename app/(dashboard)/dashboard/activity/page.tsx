import { getLocale, getTranslations } from 'next-intl/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ActivityList } from '@/components/activity/ActivityList';
import { getActivityLogs } from '@/lib/db/queries';

export default async function ActivityPage() {
  const [logs, t, locale] = await Promise.all([
    getActivityLogs(),
    getTranslations('Activity'),
    getLocale()
  ]);

  return (
    <section className="flex-1 p-4 lg:p-8">
      <h1 className="title-page mb-6 lg:mb-8">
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
