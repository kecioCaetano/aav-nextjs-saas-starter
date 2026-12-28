import { Check } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { checkoutAction } from '@/lib/payments/actions';
import { getOfferedPlans } from '@/lib/payments/stripe';
import { SubmitButton } from './SubmitButton';

// Prices are fresh for one hour max
export const revalidate = 3600;

export default async function PricingPage() {
  const t = await getTranslations('Pricing');
  const { base, plus } = await getOfferedPlans();

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="sr-only">{t('title')}</h1>
      <div className="grid md:grid-cols-2 gap-8 max-w-xl mx-auto">
        <PricingCard
          name={base.product?.name || 'Base'}
          price={base.price?.unitAmount || 800}
          interval={base.price?.interval || 'month'}
          trialDays={base.price?.trialPeriodDays || 7}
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
          trialDays={plus.price?.trialPeriodDays || 7}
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
  trialDays: number;
  features: string[];
  priceId?: string;
};

async function PricingCard({
  name,
  price,
  interval,
  trialDays,
  features,
  priceId,
}: PricingCardProps) {
  const t = await getTranslations('Pricing');
  const knownInterval = BILLING_INTERVALS.find((value) => value === interval);
  const translatedInterval = knownInterval ? t(knownInterval) : interval;
  return (
    <div className="pt-6">
      <h2 className="text-2xl font-medium text-heading mb-2">{name}</h2>
      <p className="text-sm text-body-copy mb-4">
        {t('trial', { count: trialDays })}
      </p>
      <p className="text-4xl font-medium text-heading mb-6">
        ${price / 100}{' '}
        <span className="text-xl font-normal text-body-copy">
          {t('perUser', { interval: translatedInterval })}
        </span>
      </p>
      <ul className="space-y-4 mb-8">
        {features.map((feature, index) => (
          <li key={index} className="flex items-start">
            <Check className="h-5 w-5 text-brand-500 mr-2 mt-0.5 flex-shrink-0" />
            <span className="text-gray-700 dark:text-gray-300">{feature}</span>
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
