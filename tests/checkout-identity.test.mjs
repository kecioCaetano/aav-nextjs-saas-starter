import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../app/api/stripe/checkout/route';

const mocks = vi.hoisted(() => {
  const limit = vi.fn();
  const where = vi.fn(() => ({ limit }));
  const set = vi.fn(() => ({ where }));
  return {
    getUser: vi.fn(),
    setSession: vi.fn(),
    retrieveCheckout: vi.fn(),
    retrieveSubscription: vi.fn(),
    limit, where, set,
    select: vi.fn(() => ({ from: () => ({ where }) })),
    update: vi.fn(() => ({ set }))
  };
});

vi.mock('@/lib/db/drizzle', () => ({ db: { select: mocks.select, update: mocks.update } }));
vi.mock('@/lib/db/queries', () => ({ getUser: mocks.getUser }));
vi.mock('@/lib/auth/session', () => ({ setSession: mocks.setSession }));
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
  mocks.limit.mockResolvedValue([{ teamId: 3 }]);
  mocks.where.mockImplementation(() => ({ limit: mocks.limit }));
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
      expect(await GET(request)).toBe('/error');
      expect(mocks.update).not.toHaveBeenCalled();
      expect(mocks.setSession).not.toHaveBeenCalled();
      expect(consoleError).toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  it('associates a matching person-role checkout with its team', async () => {
    expect(await GET(request)).toBe('/dashboard');
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(mocks.set).toHaveBeenCalledWith(expect.objectContaining({
      stripeCustomerId: 'cus_test', stripeSubscriptionId: 'sub_test'
    }));
    expect(mocks.setSession).toHaveBeenCalledWith({ id: 12, personId: 99 });
  });
});

describe('checkout session id', () => {
  it('rejects a malformed id without calling Stripe', async () => {
    const url = 'https://example.test/api/stripe/checkout?session_id=../customers';
    expect(await GET({ url, nextUrl: new URL(url) })).toBe('/pricing');
    expect(mocks.retrieveCheckout).not.toHaveBeenCalled();
  });
});
