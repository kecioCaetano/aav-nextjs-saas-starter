import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { AuthHeader } from './AuthHeader';

type AuthFrameProps = { title: string; children: ReactNode };

/** The steel panel names the product; the form column is the same on every account page. */
export function AuthFrame({ title, children }: AuthFrameProps) {
  const t = useTranslations('Metadata');
  return (
    <main className="grid min-h-[100dvh] lg:grid-cols-[5fr_7fr]">
      <div className="plate-hatch hidden items-end bg-plate p-12 text-plate-foreground lg:flex xl:p-16">
        <p className="title-hero max-w-[9ch]">{t('description')}</p>
      </div>
      <div className="flex flex-col px-4 py-6 sm:px-8 lg:px-16 lg:py-10">
        <div className="mx-auto w-full max-w-md lg:mx-0">
          <AuthHeader />
          <h1 className="title-page mt-14 mb-8 lg:mt-24">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}
