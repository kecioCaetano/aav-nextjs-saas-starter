'use client';

import { useTranslations } from 'next-intl';
import { ErrorNotice } from '@/components/errors/ErrorNotice';

type DashboardErrorProps = { retry: () => void };

export default function DashboardError({ retry }: DashboardErrorProps) {
  const t = useTranslations('ErrorPage');
  return (
    <section className="flex-1 p-4 lg:p-8">
      <h1 className="text-lg lg:text-2xl font-medium text-heading mb-6">{t('title')}</h1>
      <ErrorNotice onRetry={retry} />
    </section>
  );
}
