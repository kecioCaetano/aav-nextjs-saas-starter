import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  redirect: (path) => { throw new Error(`redirect:${path}`); }
}));
vi.mock('@/lib/db/queries', () => ({ getUser: async () => null }));
vi.mock('@/lib/db/drizzle', () => ({ db: {} }));
vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_unit');

const { createCheckoutSession } = await import('../lib/payments/stripe');

describe('createCheckoutSession without an account', () => {
  it('encodes the price in the sign-up link', async () => {
    await expect(createCheckoutSession({ team: null, priceId: 'a&b=c' }))
      .rejects.toThrow('redirect:/sign-up?redirect=checkout&priceId=a%26b%3Dc');
  });
});
