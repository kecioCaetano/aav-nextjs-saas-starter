import { Effect } from 'effect';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/auth/rate-limit';
import { RepositoriesLive } from '@/lib/effect/auth-layers';
import { LeaderRequiredError, TeamNotFoundError } from '@/lib/effect/errors';
import { runOrThrow } from '@/lib/effect/run';
import { Repositories } from '@/lib/effect/services';
import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/payments/stripe';
import Stripe from 'stripe';
import { getUser } from '@/lib/db/queries';
import type { User } from '@/lib/db/schema';
import { z } from 'zod';
import { logError } from '@/lib/log';

const sessionIdSchema = z.string().regex(/^cs_\w+$/).max(255);

async function retrieveCheckoutDetails(sessionId: string) {
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ['customer', 'subscription'],
  });

  if (!session.customer || typeof session.customer === 'string') {
    throw new Error('Invalid customer data from Stripe.');
  }

  const subscriptionId =
    typeof session.subscription === 'string'
      ? session.subscription
      : session.subscription?.id;

  if (!subscriptionId) {
    throw new Error('No subscription found for this session.');
  }

  const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
    expand: ['items.data.price.product'],
  });

  const plan = subscription.items.data[0]?.price;

  if (!plan) {
    throw new Error('No plan found for this subscription.');
  }

  const product = plan.product as Stripe.Product;

  if (!product.id) {
    throw new Error('No product ID found for this subscription.');
  }

  return {
    session,
    customerId: session.customer.id,
    subscriptionId,
    productId: product.id,
    planName: product.name,
    subscriptionStatus: subscription.status,
  };
}

const saveTeamSubscriptionEffect = (
  user: User,
  details: Awaited<ReturnType<typeof retrieveCheckoutDetails>>
) =>
  Effect.gen(function* () {
    const repositories = yield* Repositories;
    if (!(yield* repositories.use(({ account }) => account.hasLeaderRole(user.personId)))) {
      return yield* new LeaderRequiredError({ message: 'Only a Leader can change the subscription.' });
    }
    const membership = yield* repositories.use(({ team }) => team.findMembership(user.id));
    if (!membership) {
      return yield* new TeamNotFoundError({ message: 'User is not associated with any team.' });
    }

    yield* repositories.use(({ team }) =>
      team.updateSubscription(membership.teamId, {
        stripeCustomerId: details.customerId,
        stripeSubscriptionId: details.subscriptionId,
        stripeProductId: details.productId,
        planName: details.planName,
        subscriptionStatus: details.subscriptionStatus
      })
    );
  });

export async function GET(request: NextRequest): Promise<NextResponse> {
  const searchParams = request.nextUrl.searchParams;
  const sessionId = sessionIdSchema.safeParse(searchParams.get('session_id'));

  if (!sessionId.success) {
    return NextResponse.redirect(new URL('/pricing', request.url));
  }

  try {
    const user = await getUser();
    if (!user) return NextResponse.redirect(new URL('/sign-in', request.url));
    await runOrThrow(
      enforceRateLimit(RATE_LIMITS.checkoutReturn, { userId: user.id }).pipe(Effect.provide(RepositoriesLive))
    );

    const details = await retrieveCheckoutDetails(sessionId.data);
    const userId = details.session.client_reference_id;
    if (details.session.metadata?.identity !== 'people-role' || userId !== String(user.id)) {
      throw new Error('Checkout session does not match the authenticated person role.');
    }

    await runOrThrow(
      saveTeamSubscriptionEffect(user, details).pipe(Effect.provide(RepositoriesLive))
    );

    return NextResponse.redirect(new URL('/dashboard', request.url));
  } catch (error) {
    logError('Error handling successful checkout:', error);
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }
}
