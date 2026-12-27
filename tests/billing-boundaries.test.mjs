import { afterAll, describe, expect, it, vi } from 'vitest';
import { checkoutAction } from '../lib/payments/actions';
import { POST } from '../app/api/stripe/webhook/route';

const mocks = vi.hoisted(() => ({ createCheckoutSession: vi.fn() }));

vi.mock('@/lib/auth/middleware', () => ({ withTeam: (action) => (formData) => action(formData, { id: 1 }) }));
vi.mock('next/navigation', () => ({ redirect: (path) => { throw new Error(`redirect:${path}`); } }));
vi.mock('@/lib/payments/stripe', () => ({ createCheckoutSession: mocks.createCheckoutSession }));
// lib/payments/actions imports the module by relative path.
vi.mock('../lib/payments/stripe', () => ({ createCheckoutSession: mocks.createCheckoutSession }));

afterAll(() => {
  vi.unstubAllEnvs();
});

describe('checkout action', () => {
  it.each([[{}], [{ priceId: '' }], [{ priceId: 'p'.repeat(256) }]])('refuses %o', async (values) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) data.set(key, value);
    await expect(checkoutAction(data)).rejects.toThrow('redirect:/pricing');
    expect(mocks.createCheckoutSession).not.toHaveBeenCalled();
  });
});

describe('Stripe webhook configuration', () => {
  it('names the missing secret instead of reporting a bad signature', async () => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', '');
    const request = { text: async () => '{}', headers: new Headers() };
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await POST(request);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ success: false, error: 'Webhook processing failed.' });
    expect(consoleError.mock.lastCall[1].message).toBe('STRIPE_WEBHOOK_SECRET is not configured');
    consoleError.mockRestore();
  });
});
