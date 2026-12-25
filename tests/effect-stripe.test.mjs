import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Effect, Layer } from 'effect';

vi.mock('next/headers', () => ({ cookies: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/lib/db/drizzle', () => ({ db: {} }));

let handleSubscriptionChangeEffect;
let Repositories;

beforeAll(async () => {
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_unit');
  ({ handleSubscriptionChangeEffect } = await import('../lib/payments/stripe'));
  ({ Repositories } = await import('../lib/effect/services'));
});

const subscription = (status) => ({
  id: 'sub_1',
  customer: 'cus_1',
  status,
  items: { data: [{ plan: { product: { id: 'prod_1', name: 'Plus' } } }] }
});

// Each repositories.use call returns the next queued result; calls are recorded for assertions.
const dbLayer = (results) => {
  const calls = [];
  const queue = [...results];
  return {
    calls,
    layer: Layer.succeed(Repositories, {
      use: (f) => {
        calls.push(f);
        return Effect.succeed(queue.shift());
      }
    })
  };
};

describe('handleSubscriptionChangeEffect', () => {
  it('updates the team for active subscriptions', async () => {
    const { calls, layer } = dbLayer([{ id: 3 }, undefined]);
    await Effect.runPromise(handleSubscriptionChangeEffect(subscription('active')).pipe(Effect.provide(layer)));
    expect(calls).toHaveLength(2);
  });

  it('only looks the team up when the status needs no change', async () => {
    const { calls, layer } = dbLayer([{ id: 3 }]);
    await Effect.runPromise(handleSubscriptionChangeEffect(subscription('incomplete')).pipe(Effect.provide(layer)));
    expect(calls).toHaveLength(1);
  });

  it('logs and stops when no team matches the customer', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { calls, layer } = dbLayer([undefined]);
    await Effect.runPromise(handleSubscriptionChangeEffect(subscription('active')).pipe(Effect.provide(layer)));
    expect(calls).toHaveLength(1);
    expect(consoleError).toHaveBeenCalledWith('Team not found for Stripe customer:', 'cus_1');
    consoleError.mockRestore();
  });
});
