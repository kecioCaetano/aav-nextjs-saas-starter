import { Check } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { checkoutAction } from '@/lib/payments/actions';
import { getOfferedPlans } from '@/lib/payments/stripe';
import { TRIAL_DAYS } from '@/lib/payments/trial';
import { SubmitButton } from './SubmitButton';

// Prices are fresh for one hour max
export const revalidate = 3600;

export default async function PricingPage() {
  const t = await getTranslations('Pricing');
  const { base, plus } = await getOfferedPlans();

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="sr-only">{t('title')}</h1>
      <div className="grid md:grid-cols-2 max-w-4xl border border-t-2 border-hairline border-t-heading bg-card max-md:divide-y md:divide-x divide-hairline">
        <PricingCard
          name={base.product?.name || 'Base'}
          price={base.price?.unitAmount || 800}
          interval={base.price?.interval || 'month'}
          features={[
            t('unlimitedUsage'),
            t('unlimitedMembers'),
            t('emailSupport'),
          ]}
          priceId={base.price?.id}
        />
        <PricingCard
          name={plus.product?.name || 'Plus'}
          price={plus.price?.unitAmount || 1200}
          interval={plus.price?.interval || 'month'}
          features={[
            t('baseFeatures'),
            t('earlyAccess'),
            t('slackSupport'),
          ]}
          priceId={plus.price?.id}
        />
      </div>
    </main>
  );
}

const BILLING_INTERVALS = ['day', 'week', 'month', 'year'] as const;

type PricingCardProps = {
  name: string;
  price: number;
  interval: string;
  features: string[];
  priceId?: string;
};

async function PricingCard({
  name,
  price,
  interval,
  features,
  priceId,
}: PricingCardProps) {
  const t = await getTranslations('Pricing');
  const knownInterval = BILLING_INTERVALS.find((value) => value === interval);
  const translatedInterval = knownInterval ? t(knownInterval) : interval;
  return (
    <div className="p-6 sm:p-8">
      <h2 className="title-page mb-2">{name}</h2>
      <p className="text-sm text-body-copy mb-4">
        {t('trial', { count: TRIAL_DAYS })}
      </p>
      <p className="mb-6 font-display text-5xl font-semibold text-heading">
        ${price / 100}{' '}
        <span className="text-xl text-body-copy">
          {t('perUser', { interval: translatedInterval })}
        </span>
      </p>
      <ul className="space-y-4 mb-8">
        {features.map((feature) => (
          <li key={feature} className="flex items-start">
            <Check className="h-5 w-5 text-success mr-2 mt-0.5 flex-shrink-0" />
            <span className="text-label">{feature}</span>
          </li>
        ))}
      </ul>
      <form action={checkoutAction}>
        <input type="hidden" name="priceId" value={priceId} />
        <SubmitButton />
      </form>
    </div>
  );
}
