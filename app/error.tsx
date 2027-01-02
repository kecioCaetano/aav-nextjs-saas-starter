'use client';

import { useTranslations } from 'next-intl';
import { ErrorNotice } from '@/components/errors/ErrorNotice';

type ErrorPageProps = { retry: () => void };

export default function ErrorPage({ retry }: ErrorPageProps) {
  const t = useTranslations('ErrorPage');
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-7xl items-end px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-2xl space-y-6 border-l-4 border-heading pl-6 sm:pl-10">
        <h1 className="title-hero">{t('title')}</h1>
        <ErrorNotice onRetry={retry} />
      </div>
    </main>
  );
}
