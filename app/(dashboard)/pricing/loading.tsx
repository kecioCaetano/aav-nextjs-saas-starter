import { useTranslations } from 'next-intl';

function PlanSkeleton() {
  return (
    <div className="animate-pulse pt-6" aria-hidden="true">
      <div className="mb-2 h-8 w-24 rounded bg-muted" />
      <div className="mb-4 h-5 w-40 rounded bg-muted" />
      <div className="mb-6 h-10 w-48 rounded bg-muted" />
      <div className="mb-8 h-26 rounded bg-muted" />
      <div className="h-9 rounded bg-muted" />
    </div>
  );
}

/** Shown until Stripe answers with the prices. */
export default function PricingLoading() {
  const t = useTranslations('Pricing');
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="sr-only">{t('title')}</h1>
      <div className="grid md:grid-cols-2 gap-8 max-w-xl mx-auto">
        <PlanSkeleton />
        <PlanSkeleton />
      </div>
    </main>
  );
}
