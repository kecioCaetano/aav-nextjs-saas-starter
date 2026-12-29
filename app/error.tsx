'use client';

import { useTranslations } from 'next-intl';
import { ErrorNotice } from '@/components/errors/ErrorNotice';

type ErrorPageProps = { retry: () => void };

export default function ErrorPage({ retry }: ErrorPageProps) {
  const t = useTranslations('ErrorPage');
  return (
    <main className="flex items-center justify-center min-h-[100dvh]">
      <div className="max-w-md space-y-8 p-4 text-center">
        <h1 className="text-4xl font-bold text-heading tracking-tight">{t('title')}</h1>
        <ErrorNotice onRetry={retry} />
      </div>
    </main>
  );
}
