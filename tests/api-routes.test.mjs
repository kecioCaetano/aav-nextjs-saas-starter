import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetcher } from '../lib/api/fetcher';

const mocks = vi.hoisted(() => ({
  getPublicUser: vi.fn(),
  getTeamForUser: vi.fn(),
  constructEvent: vi.fn(),
  handleSubscriptionChange: vi.fn()
}));

vi.mock('@/lib/db/queries', () => ({
  getPublicUser: mocks.getPublicUser,
  getTeamForUser: mocks.getTeamForUser
}));
vi.mock('@/lib/payments/stripe', () => ({
  stripe: { webhooks: { constructEvent: mocks.constructEvent } },
  handleSubscriptionChange: mocks.handleSubscriptionChange
}));

let getUserRoute;
let getTeamRoute;
let webhook;

beforeAll(async () => {
  ({ GET: getUserRoute } = await import('../app/api/user/route'));
  ({ GET: getTeamRoute } = await import('../app/api/team/route'));
  vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_test');
  ({ POST: webhook } = await import('../app/api/stripe/webhook/route'));
});

beforeEach(() => {
  vi.resetAllMocks();
});

const webhookRequest = () =>
  new Request('https://example.test/api/stripe/webhook', {
    method: 'POST',
    body: '{}',
    headers: { 'stripe-signature': 'sig' }
  });

const subscriptionEvent = { type: 'customer.subscription.updated', data: { object: { id: 'sub_1' } } };

const ok = (data) => ({ success: true, data, error: null });
const failed = (error) => ({ success: false, data: null, error });

describe('account and team routes', () => {
  it('wraps the signed-in user and team', async () => {
    mocks.getPublicUser.mockResolvedValue({ id: 1 });
    mocks.getTeamForUser.mockResolvedValue({ id: 2 });
    expect(await (await getUserRoute()).json()).toEqual(ok({ id: 1 }));
    expect(await (await getTeamRoute()).json()).toEqual(ok({ id: 2 }));
  });

  it('answers 200 with null data when signed out', async () => {
    mocks.getPublicUser.mockResolvedValue(null);
    mocks.getTeamForUser.mockResolvedValue(null);
    for (const response of [await getUserRoute(), await getTeamRoute()]) {
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(ok(null));
    }
  });

  it('answers 500 without leaking the failure', async () => {
    mocks.getPublicUser.mockRejectedValue(new Error('password=secret'));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await getUserRoute();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual(failed('Request failed.'));
    consoleError.mockRestore();
  });
});

describe('client fetcher', () => {
  const respond = (body) => vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body)));

  it('returns data and throws the envelope error', async () => {
    respond(ok({ id: 1 }));
    await expect(apiFetcher('/api/user')).resolves.toEqual({ id: 1 });
    respond(failed('Request failed.'));
    await expect(apiFetcher('/api/user')).rejects.toThrow('Request failed.');
    vi.unstubAllGlobals();
  });
});

describe('Stripe webhook route', () => {
  it('rejects a bad signature with 400', async () => {
    mocks.constructEvent.mockImplementation(() => { throw new Error('bad'); });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await webhook(webhookRequest());
    expect(response.status).toBe(400);
    expect(mocks.handleSubscriptionChange).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('acknowledges a processed subscription event', async () => {
    mocks.constructEvent.mockReturnValue(subscriptionEvent);
    const response = await webhook(webhookRequest());
    expect(response.status).toBe(200);
    expect(mocks.handleSubscriptionChange).toHaveBeenCalledWith({ id: 'sub_1' });
  });

  it('answers 500 when processing fails, so Stripe retries', async () => {
    mocks.constructEvent.mockReturnValue(subscriptionEvent);
    mocks.handleSubscriptionChange.mockRejectedValue(new Error('down'));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await webhook(webhookRequest());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual(failed('Webhook processing failed.'));
    consoleError.mockRestore();
  });
});
