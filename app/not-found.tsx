import Link from 'next/link';
import Image from 'next/image';
import { useTranslations } from 'next-intl';

export default function NotFound() {
  const t = useTranslations('NotFound');
  return (
    <main className="flex items-center justify-center min-h-[100dvh]">
      <div className="max-w-md space-y-8 p-4 text-center">
        <div className="flex justify-center">
          <Image src="/images/proller-icon.svg" alt="Proller" width={48} height={48} />
        </div>
        <h1 className="text-4xl font-bold text-heading tracking-tight">
          {t('title')}
        </h1>
        <p className="text-base text-hint">
          {t('description')}
        </p>
        <Link
          href="/"
          className="max-w-48 mx-auto flex justify-center py-2 px-4 border border-field-border rounded-sm shadow-sm text-sm font-medium text-label bg-white dark:bg-card hover:bg-gray-50 dark:hover:bg-accent focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500"
        >
          {t('back')}
        </Link>
      </div>
    </main>
  );
}
