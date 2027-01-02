import Link from 'next/link';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  const t = useTranslations('NotFound');
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-7xl items-end px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-2xl space-y-6 border-l-4 border-heading pl-6 sm:pl-10">
        <Image src="/images/proller-icon.svg" alt="Proller" width={48} height={48} />
        <h1 className="title-hero">
          {t('title')}
        </h1>
        <p className="max-w-prose text-base text-body-copy">
          {t('description')}
        </p>
        <Button asChild size="lg">
          <Link href="/">{t('back')}</Link>
        </Button>
      </div>
    </main>
  );
}
