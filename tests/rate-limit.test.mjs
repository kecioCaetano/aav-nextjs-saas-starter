import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Effect, Layer } from 'effect';
import { clientNetwork } from '../lib/auth/client-ip';
import { enforceRateLimit, isRateLimited, RATE_LIMITS } from '../lib/auth/rate-limit';
import { Repositories } from '../lib/effect/services';

const mocks = vi.hoisted(() => ({ ip: '203.0.113.7' }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers(mocks.ip ? { 'x-vercel-forwarded-for': mocks.ip } : {})
}));

let counts;
const run = (effect) => Effect.runPromise(effect.pipe(Effect.provide(Layer.succeed(Repositories, {
  use: (f) => Effect.promise(() => f({
    rateLimit: {
      hit: async (key, now, windowMs) => {
        counts.set(key, (counts.get(key) ?? 0) + 1);
        return { count: counts.get(key), expiresAt: new Date(now.getTime() + windowMs) };
      },
      deleteExpired: async () => {}
    }
  }))
}))));

beforeEach(() => {
  counts = new Map();
  mocks.ip = '203.0.113.7';
  vi.stubEnv('AUTH_SECRET', 'test-only-session-signing-secret');
  vi.stubEnv('VERCEL', '1');
});

const allowedAttempts = async (policy, subjectFor, attempts) => {
  let allowed = 0;
  for (let i = 0; i < attempts; i++) {
    if (!await run(isRateLimited(policy, subjectFor(i)))) allowed++;
  }
  return allowed;
};

describe('sign-in limits', () => {
  it('allows 10 attempts on one account from one address', async () => {
    expect(await allowedAttempts(RATE_LIMITS.signIn, () => ({ email: 'a@example.test' }), 12)).toBe(10);
  });

  it('allows 50 attempts on many accounts from one address', async () => {
    expect(await allowedAttempts(RATE_LIMITS.signIn, (i) => ({ email: `${i}@example.test` }), 55)).toBe(50);
  });

  it('allows 100 attempts on one account from many addresses', async () => {
    expect(await allowedAttempts(RATE_LIMITS.signIn, (i) => {
      mocks.ip = `198.51.100.${i}`;
      return { email: 'a@example.test' };
    }, 105)).toBe(100);
  });

  it('does not let refused attempts from one address lock the account', async () => {
    await allowedAttempts(RATE_LIMITS.signIn, () => ({ email: 'a@example.test' }), 150);
    mocks.ip = '198.51.100.1';
    expect(await run(isRateLimited(RATE_LIMITS.signIn, { email: 'a@example.test' }))).toBe(false);
  });
});

describe('rate limit identifiers', () => {
  it('counts users and endpoints separately', async () => {
    expect(await allowedAttempts(RATE_LIMITS.updatePassword, () => ({ userId: 1 }), 11)).toBe(10);
    expect(await run(isRateLimited(RATE_LIMITS.updatePassword, { userId: 2 }))).toBe(false);
    expect(await run(isRateLimited(RATE_LIMITS.deleteAccount, { userId: 1 }))).toBe(false);
  });

  it('stores neither addresses nor emails', async () => {
    await run(enforceRateLimit(RATE_LIMITS.signIn, { email: 'a@example.test' }));
    expect(counts.size).toBe(3);
    for (const key of counts.keys()) expect(key).toMatch(/^[a-f0-9]{64}$/);
  });

  it('ignores the header outside Vercel, where a client could send it', async () => {
    vi.stubEnv('VERCEL', '');
    await run(enforceRateLimit(RATE_LIMITS.readUser));
    expect(counts.size).toBe(0);
  });

  it('does not pool clients without an address', async () => {
    mocks.ip = '';
    await run(enforceRateLimit(RATE_LIMITS.readUser));
    expect(counts.size).toBe(0);
  });

  it('reports when to retry', async () => {
    await allowedAttempts(RATE_LIMITS.updatePassword, () => ({ userId: 1 }), 10);
    const error = await run(enforceRateLimit(RATE_LIMITS.updatePassword, { userId: 1 }).pipe(Effect.flip));
    expect(error).toMatchObject({ _tag: 'RateLimitedError', retryAfterMs: 15 * 60 * 1000 });
  });
});

describe('clientNetwork', () => {
  it.each([
    ['203.0.113.7', '203.0.113.7'],
    ['::ffff:203.0.113.7', '203.0.113.7'],
    ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2'],
    ['2001:0DB8:1:2::9', '2001:db8:1:2'],
    ['2001:db8::1', '2001:db8:0:0'],
    ['::1', '0:0:0:0'],
    ['not-an-address', null]
  ])('%s is %s', (address, network) => {
    expect(clientNetwork(address)).toBe(network);
  });
});
