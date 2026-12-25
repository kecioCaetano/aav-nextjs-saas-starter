import Stripe from 'stripe';
import { handleSubscriptionChange, stripe } from '@/lib/payments/stripe';
import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api/response';

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;

export async function POST(request: NextRequest) {
  const payload = await request.text();
  const signature = request.headers.get('stripe-signature') as string;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch (err) {
    console.error('Webhook signature verification failed.', err);
    return apiError('Webhook signature verification failed.', 400);
  }

  switch (event.type) {
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      const subscription = event.data.object as Stripe.Subscription;
      try {
        await handleSubscriptionChange(subscription);
      } catch (error) {
        console.error('Webhook processing failed.', error);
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
