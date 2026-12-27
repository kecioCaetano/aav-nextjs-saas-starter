import Stripe from 'stripe';
import { handleSubscriptionChange, stripe } from '@/lib/payments/stripe';
import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api/response';
import { Effect } from 'effect';
import { isRateLimited, RATE_LIMITS } from '@/lib/auth/rate-limit';
import { RepositoriesLive } from '@/lib/effect/auth-layers';
import { runOrThrow } from '@/lib/effect/run';
import { requireEnv } from '@/lib/env';
import { logError } from '@/lib/log';

/** Whether this client keeps sending bad signatures; those are no longer logged. */
async function isFloodingFailures(): Promise<boolean> {
  try {
    return await runOrThrow(
      isRateLimited(RATE_LIMITS.webhookFailure).pipe(Effect.provide(RepositoriesLive))
    );
  } catch (error) {
    logError('Webhook rate limit failed.', error);
    return false;
  }
}

export async function POST(request: NextRequest): Promise<Response> {
  let webhookSecret: string;
  let payload: string;

  try {
    webhookSecret = requireEnv('STRIPE_WEBHOOK_SECRET');
    payload = await request.text();
  } catch (error) {
    logError('Webhook could not be read.', error);
    return apiError('Webhook processing failed.', 500);
  }

  const signature = request.headers.get('stripe-signature') as string;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch (err) {
    if (await isFloodingFailures()) return apiError('Too many requests.', 429);
    logError('Webhook signature verification failed.', err);
    return apiError('Webhook signature verification failed.', 400);
  }

  switch (event.type) {
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      const subscription = event.data.object as Stripe.Subscription;
      try {
        await handleSubscriptionChange(subscription);
      } catch (error) {
        logError('Webhook processing failed.', error);
        // Stripe retries only when the response is not 2xx.
        return apiError('Webhook processing failed.', 500);
      }
      break;
    default:
      // Other event types are intentionally ignored.
      break;
  }

  return apiSuccess({ received: true });
}
