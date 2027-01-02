import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(), hasLeaderRole: vi.fn(), createCheckout: vi.fn(), createPortal: vi.fn()
}));

vi.mock('stripe', () => ({
  default: class {
    prices = { list: async () => ({ data: [
      { id: 'price_base', product: 'prod_base' },
      { id: 'price_plus', product: 'prod_plus' },
      { id: 'price_hidden', product: 'prod_plus' },
      { id: 'price_internal', product: 'prod_internal' }
    ] }) };
    products = { list: async () => ({ data: [
      { id: 'prod_base', name: 'Base' }, { id: 'prod_plus', name: 'Plus' }, { id: 'prod_internal', name: 'Internal' }
    ] }) };
    checkout = { sessions: { create: mocks.createCheckout } };
    billingPortal = {
      configurations: { list: async () => ({ data: [{ id: 'bpc_1' }] }) },
      sessions: { create: mocks.createPortal }
    };
  }
}));
vi.mock('next/navigation', () => ({
  redirect: (path) => { throw new Error(`redirect:${path}`); }
}));
vi.mock('@/lib/db/queries', () => ({ getUser: mocks.getUser }));
vi.mock('@/lib/effect/auth-layers', async () => {
  const { Effect, Layer } = await import('effect');
  const { Repositories } = await import('../lib/effect/services');
  return {
    RepositoriesLive: Layer.succeed(Repositories, {
      use: (f) => Effect.promise(() => f({ account: { hasLeaderRole: mocks.hasLeaderRole } }))
    })
  };
});
vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_unit');
vi.stubEnv('BASE_URL', 'https://app.example.test');

const { createCheckoutSession, createCustomerPortalSession } = await import('../lib/payments/stripe');
const team = { id: 3, stripeCustomerId: 'cus_1', stripeProductId: 'prod_plus' };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ id: 12, personId: 99 });
  mocks.hasLeaderRole.mockResolvedValue(true);
  mocks.createCheckout.mockResolvedValue({ url: 'https://checkout.stripe.com/c/1' });
  mocks.createPortal.mockResolvedValue({ url: 'https://billing.stripe.com/p/1' });
});

describe('billing is Leader-only', () => {
  it('lets a Leader check out and open the portal', async () => {
    await expect(createCheckoutSession({ team, priceId: 'price_plus' }))
      .rejects.toThrow('redirect:https://checkout.stripe.com/c/1');
    expect(await createCustomerPortalSession(team)).toEqual({ url: 'https://billing.stripe.com/p/1' });
    expect(mocks.hasLeaderRole).toHaveBeenCalledWith(99);
    expect(mocks.createCheckout.mock.calls[0][0].subscription_data).toEqual({ trial_period_days: 14 });
  });

  it('sends other members to the dashboard without calling Stripe', async () => {
    mocks.hasLeaderRole.mockResolvedValue(false);
    await expect(createCheckoutSession({ team, priceId: 'price_plus' })).rejects.toThrow('redirect:/dashboard');
    await expect(createCustomerPortalSession(team)).rejects.toThrow('redirect:/dashboard');
    expect(mocks.createCheckout).not.toHaveBeenCalled();
    expect(mocks.createPortal).not.toHaveBeenCalled();
  });

  it('refuses the portal without a user', async () => {
    mocks.getUser.mockResolvedValue(null);
    await expect(createCustomerPortalSession(team)).rejects.toThrow('redirect:/sign-in');
    expect(mocks.createPortal).not.toHaveBeenCalled();
  });
});

describe('checkout prices', () => {
  it.each(['price_hidden', 'price_internal', 'price_unknown'])('refuses %s, which the pricing page does not offer', async (priceId) => {
    await expect(createCheckoutSession({ team, priceId })).rejects.toThrow('redirect:/pricing');
    expect(mocks.createCheckout).not.toHaveBeenCalled();
  });
});
