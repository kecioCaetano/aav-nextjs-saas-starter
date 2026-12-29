import 'server-only';
import Stripe from 'stripe';
import { Effect, Layer } from 'effect';
import { redirect } from 'next/navigation';
import { RepositoriesLive } from '@/lib/effect/auth-layers';
import { BillingConfigError, StripeError, type DbError } from '@/lib/effect/errors';
import { runOrThrow } from '@/lib/effect/run';
import { requireEnv } from '@/lib/env';
import { logProblem } from '@/lib/log';
import { Repositories, StripeClient } from '@/lib/effect/services';
import type { Team, User } from '@/lib/db/schema';
import {
  getTeamByStripeCustomerIdEffect,
  getUser,
  updateTeamSubscriptionEffect
} from '@/lib/db/queries';

export const stripe = new Stripe(requireEnv('STRIPE_SECRET_KEY'), {
  apiVersion: '2025-04-30.basil'
});

export const StripeLive = Layer.succeed(
  StripeClient,
  StripeClient.of({
    use: (f) =>
      Effect.tryPromise({
        try: () => Promise.resolve(f(stripe)),
        catch: (cause) =>
          new StripeError({
            message: cause instanceof Error ? cause.message : 'Stripe request failed',
            cause
          })
      })
  })
);

type PriceSummary = {
  id: string;
  productId: string;
  unitAmount: number | null;
  currency: string;
  interval: Stripe.Price.Recurring.Interval | undefined;
  trialPeriodDays: number | null | undefined;
};

type ProductSummary = {
  id: string;
  name: string;
  description: string | null;
  defaultPriceId: string | undefined;
};

type OfferedPlan = { product?: ProductSummary; price?: PriceSummary };

const callStripe = <A>(f: (client: Stripe) => PromiseLike<A>) =>
  Effect.flatMap(StripeClient, (service) => service.use(f));

const checkoutSessionEffect = (team: Team, user: User, priceId: string) =>
  callStripe((client) =>
    client.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1
        }
      ],
      mode: 'subscription',
      success_url: `${requireEnv('BASE_URL')}/api/stripe/checkout?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${requireEnv('BASE_URL')}/pricing`,
      customer: team.stripeCustomerId || undefined,
      client_reference_id: user.id.toString(),
      metadata: { identity: 'people-role' },
      allow_promotion_codes: true,
      subscription_data: {
        trial_period_days: 14
      }
    })
  );

async function isLeader(user: User): Promise<boolean> {
  return runOrThrow(
    Effect.flatMap(Repositories, (repositories) =>
      repositories.use(({ account }) => account.hasLeaderRole(user.personId))
    ).pipe(Effect.provide(RepositoriesLive))
  );
}

/** Starts a checkout for a price on the pricing page; only Leaders manage billing. */
export async function createCheckoutSession({
  team,
  priceId
}: {
  team: Team | null;
  priceId: string;
}): Promise<never> {
  const user = await getUser();

  if (!team || !user) {
    redirect(`/sign-up?redirect=checkout&priceId=${encodeURIComponent(priceId)}`);
  }
  if (!await isLeader(user)) redirect('/dashboard');

  const { base, plus } = await getOfferedPlans();
  if (![base.price?.id, plus.price?.id].includes(priceId)) redirect('/pricing');

  const session = await runOrThrow(
    checkoutSessionEffect(team, user, priceId).pipe(Effect.provide(StripeLive))
  );

  redirect(session.url!);
}

const portalFeatures = (
  productId: string,
  priceIds: string[]
): Stripe.BillingPortal.ConfigurationCreateParams.Features => ({
  subscription_update: {
    enabled: true,
    default_allowed_updates: ['price', 'quantity', 'promotion_code'],
    proration_behavior: 'create_prorations',
    products: [{ product: productId, prices: priceIds }]
  },
  subscription_cancel: {
    enabled: true,
    mode: 'at_period_end',
    cancellation_reason: {
      enabled: true,
      options: ['too_expensive', 'missing_features', 'switched_service', 'unused', 'other']
    }
  },
  payment_method_update: {
    enabled: true
  }
});

const createPortalConfiguration = (stripeProductId: string) =>
  Effect.gen(function* () {
    const stripeClient = yield* StripeClient;

    const product = yield* stripeClient.use((c) => c.products.retrieve(stripeProductId));
    if (!product.active) {
      return yield* new BillingConfigError({
        message: "Team's product is not active in Stripe"
      });
    }

    const prices = yield* stripeClient.use((c) =>
      c.prices.list({ product: product.id, active: true })
    );
    if (prices.data.length === 0) {
      return yield* new BillingConfigError({
        message: "No active prices found for the team's product"
      });
    }

    return yield* stripeClient.use((c) =>
      c.billingPortal.configurations.create({
        business_profile: {
          headline: 'Manage your subscription'
        },
        features: portalFeatures(product.id, prices.data.map((price) => price.id))
      })
    );
  });

const portalSessionEffect = (team: Team & { stripeCustomerId: string; stripeProductId: string }) =>
  Effect.gen(function* () {
    const stripeClient = yield* StripeClient;

    const configurations = yield* stripeClient.use((c) => c.billingPortal.configurations.list());
    const configuration = configurations.data.length > 0
      ? configurations.data[0]
      : yield* createPortalConfiguration(team.stripeProductId);

    return yield* stripeClient.use((c) =>
      c.billingPortal.sessions.create({
        customer: team.stripeCustomerId,
        return_url: `${requireEnv('BASE_URL')}/dashboard`,
        configuration: configuration.id
      })
    );
  });

/** Opens the team's billing portal; only Leaders manage billing. */
export async function createCustomerPortalSession(
  team: Team
): Promise<Stripe.BillingPortal.Session> {
  const user = await getUser();
  if (!user) redirect('/sign-in');
  if (!await isLeader(user)) redirect('/dashboard');

  if (!team.stripeCustomerId || !team.stripeProductId) {
    redirect('/pricing');
  }

  return runOrThrow(
    portalSessionEffect({
      ...team,
      stripeCustomerId: team.stripeCustomerId,
      stripeProductId: team.stripeProductId
    }).pipe(Effect.provide(StripeLive))
  );
}

export const handleSubscriptionChangeEffect = (
  subscription: Stripe.Subscription
): Effect.Effect<void, DbError, Repositories> =>
  Effect.gen(function* () {
    const customerId = subscription.customer as string;
    const subscriptionId = subscription.id;
    const status = subscription.status;

    const team = yield* getTeamByStripeCustomerIdEffect(customerId);

    if (!team) {
      logProblem('Team not found for Stripe customer:', customerId);
      return;
    }

    if (status === 'active' || status === 'trialing') {
      const plan = subscription.items.data[0]?.plan;
      yield* updateTeamSubscriptionEffect(team.id, {
        stripeSubscriptionId: subscriptionId,
        stripeProductId: plan?.product as string,
        planName: (plan?.product as Stripe.Product).name,
        subscriptionStatus: status
      });
    } else if (status === 'canceled' || status === 'unpaid') {
      yield* updateTeamSubscriptionEffect(team.id, {
        stripeSubscriptionId: null,
        stripeProductId: null,
        planName: null,
        subscriptionStatus: status
      });
    }
  });

export async function handleSubscriptionChange(subscription: Stripe.Subscription): Promise<void> {
  await runOrThrow(handleSubscriptionChangeEffect(subscription).pipe(Effect.provide(RepositoriesLive)));
}

export async function getStripePrices(): Promise<PriceSummary[]> {
  const prices = await runOrThrow(
    callStripe((c) =>
      c.prices.list({
        expand: ['data.product'],
        active: true,
        type: 'recurring'
      })
    ).pipe(Effect.provide(StripeLive))
  );

  return prices.data.map((price) => ({
    id: price.id,
    productId:
      typeof price.product === 'string' ? price.product : price.product.id,
    unitAmount: price.unit_amount,
    currency: price.currency,
    interval: price.recurring?.interval,
    trialPeriodDays: price.recurring?.trial_period_days
  }));
}

export async function getStripeProducts(): Promise<ProductSummary[]> {
  const products = await runOrThrow(
    callStripe((c) =>
      c.products.list({
        active: true,
        expand: ['data.default_price']
      })
    ).pipe(Effect.provide(StripeLive))
  );

  return products.data.map((product) => ({
    id: product.id,
    name: product.name,
    description: product.description,
    defaultPriceId:
      typeof product.default_price === 'string'
        ? product.default_price
        : product.default_price?.id
  }));
}

/** The plans on the pricing page, which are the only ones checkout accepts. */
export async function getOfferedPlans(): Promise<{ base: OfferedPlan; plus: OfferedPlan }> {
  const [prices, products] = await Promise.all([getStripePrices(), getStripeProducts()]);
  const planNamed = (name: string): OfferedPlan => {
    const product = products.find((candidate) => candidate.name === name);
    return { product, price: prices.find((price) => price.productId === product?.id) };
  };
  return { base: planNamed('Base'), plus: planNamed('Plus') };
}
