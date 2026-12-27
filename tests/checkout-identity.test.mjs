import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../app/api/stripe/checkout/route';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  retrieveCheckout: vi.fn(),
  retrieveSubscription: vi.fn(),
  hasLeaderRole: vi.fn(),
  findMembership: vi.fn(),
  updateSubscription: vi.fn()
}));

vi.mock('@/lib/effect/auth-layers', async () => {
  const { Effect, Layer } = await import('effect');
  const { Repositories } = await import('../lib/effect/services');
  return {
    RepositoriesLive: Layer.succeed(Repositories, {
      use: (f) => Effect.promise(async () => f({
        account: { hasLeaderRole: mocks.hasLeaderRole },
        team: { findMembership: mocks.findMembership, updateSubscription: mocks.updateSubscription }
      }))
    })
  };
});
vi.mock('@/lib/auth/rate-limit', async (importOriginal) => {
  const { Effect } = await import('effect');
  return {
    ...await importOriginal(),
    enforceRateLimit: () => Effect.void,
    isRateLimited: () => Effect.succeed(false)
  };
});
vi.mock('@/lib/db/queries', () => ({ getUser: mocks.getUser }));
vi.mock('@/lib/payments/stripe', () => ({
  stripe: {
    checkout: { sessions: { retrieve: mocks.retrieveCheckout } },
    subscriptions: { retrieve: mocks.retrieveSubscription }
  }
}));
vi.mock('next/server', () => ({ NextResponse: { redirect: (url) => url.pathname } }));

const request = {
  url: 'https://example.test/api/stripe/checkout?session_id=cs_test',
  nextUrl: new URL('https://example.test/api/stripe/checkout?session_id=cs_test')
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ id: 12, personId: 99 });
  mocks.retrieveCheckout.mockResolvedValue({
    customer: { id: 'cus_test' }, subscription: 'sub_test',
    client_reference_id: '12', metadata: { identity: 'people-role' }
  });
  mocks.retrieveSubscription.mockResolvedValue({
    status: 'active', items: { data: [{ price: { product: { id: 'prod_test', name: 'Plan' } } }] }
  });
  mocks.hasLeaderRole.mockResolvedValue(true);
  mocks.findMembership.mockResolvedValue({ teamId: 3 });
});

describe('checkout identity', () => {
  it.each([
    [{}, '12'],
    [{ identity: 'people-role' }, '99']
  ])('rejects legacy or mismatched identities', async (metadata, reference) => {
    mocks.retrieveCheckout.mockResolvedValue({
      customer: { id: 'cus_test' }, subscription: 'sub_test',
      client_reference_id: reference, metadata
    });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(await GET(request)).toBe('/dashboard');
      expect(mocks.updateSubscription).not.toHaveBeenCalled();
      expect(consoleError).toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  it('associates a matching person-role checkout with its team', async () => {
    expect(await GET(request)).toBe('/dashboard');
    expect(mocks.updateSubscription).toHaveBeenCalledOnce();
    expect(mocks.updateSubscription).toHaveBeenCalledWith(3, expect.objectContaining({
      stripeCustomerId: 'cus_test', stripeSubscriptionId: 'sub_test'
    }));
  });
});

describe('checkout by a member who is not Leader', () => {
  it('does not change the team subscription', async () => {
    mocks.hasLeaderRole.mockResolvedValue(false);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await GET(request)).toBe('/dashboard');
    expect(mocks.hasLeaderRole).toHaveBeenCalledWith(99);
    expect(mocks.updateSubscription).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});

describe('checkout return without a session', () => {
  it('asks for sign-in without calling Stripe', async () => {
    mocks.getUser.mockResolvedValue(null);
    expect(await GET(request)).toBe('/sign-in');
    expect(mocks.retrieveCheckout).not.toHaveBeenCalled();
  });
});

describe('checkout session id', () => {
  it('rejects a malformed id without calling Stripe', async () => {
    const url = 'https://example.test/api/stripe/checkout?session_id=../customers';
    expect(await GET({ url, nextUrl: new URL(url) })).toBe('/pricing');
    expect(mocks.retrieveCheckout).not.toHaveBeenCalled();
  });
});
