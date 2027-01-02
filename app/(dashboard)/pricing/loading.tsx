import { useTranslations } from 'next-intl';

function PlanSkeleton() {
  return (
    <div className="animate-pulse p-6 sm:p-8" aria-hidden="true">
      <div className="mb-2 h-13 w-24 rounded-sm bg-muted" />
      <div className="mb-4 h-5 w-40 rounded-sm bg-muted" />
      <div className="mb-6 h-12 w-48 rounded-sm bg-muted" />
      <div className="mb-8 h-26 rounded-sm bg-muted" />
      <div className="h-12 rounded-sm bg-muted" />
    </div>
  );
}

/** Shown until Stripe answers with the prices. */
export default function PricingLoading() {
  const t = useTranslations('Pricing');
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="sr-only">{t('title')}</h1>
      <div className="grid md:grid-cols-2 max-w-4xl border border-t-2 border-hairline border-t-heading bg-card max-md:divide-y md:divide-x divide-hairline">
        <PlanSkeleton />
        <PlanSkeleton />
      </div>
    </main>
  );
}
