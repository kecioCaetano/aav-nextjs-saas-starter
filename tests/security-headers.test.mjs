import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { signToken } from '../lib/auth/session';
import { securityHeaders } from '../lib/security-headers';
import nextConfig from '../next.config';
import { config, proxy } from '../proxy';

afterEach(() => vi.unstubAllEnvs());

const PRODUCTION_HEADERS = [
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self' https://checkout.stripe.com https://billing.stripe.com"
    ].join('; ')
  },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }
];

const valueOf = (environment, key) =>
  securityHeaders(environment).find((header) => header.key === key)?.value;

describe('security headers', () => {
  it('sends exactly these in production; a change here loosens or tightens every page', () => {
    expect(securityHeaders('production')).toEqual(PRODUCTION_HEADERS);
  });

  it('applies them to every path, with stricter ones where the signup token is', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(await nextConfig.headers()).toEqual([
      { source: '/:path*', headers: PRODUCTION_HEADERS },
      {
        source: '/complete-sign-up',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Cache-Control', value: 'no-store' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' }
        ]
      }
    ]);
  });

  it('accepts Server Actions from this site only', () => {
    expect(nextConfig.experimental?.serverActions?.allowedOrigins).toBeUndefined();
    expect(nextConfig.serverActions?.allowedOrigins).toBeUndefined();
  });

  it('puts no settings or source maps in the browser bundle', () => {
    expect(nextConfig.env).toBeUndefined();
    expect(nextConfig.productionBrowserSourceMaps).toBeFalsy();
  });

  it('allows eval only in development', () => {
    expect(valueOf('development', 'Content-Security-Policy')).toContain("'unsafe-eval'");
    expect(valueOf('production', 'Content-Security-Policy')).not.toContain("'unsafe-eval'");
  });

  it('requires HTTPS only in production', () => {
    expect(valueOf('production', 'Strict-Transport-Security')).toBeDefined();
    expect(valueOf('development', 'Strict-Transport-Security')).toBeUndefined();
  });

  it('never allows inline scripts without a nonce', () => {
    for (const environment of ['development', 'production']) {
      expect(valueOf(environment, 'Content-Security-Policy')).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    }
  });
});

describe('script nonces', () => {
  const visit = (headers) => proxy(new NextRequest('https://app.example.test/sign-in', { headers }));
  const nonceIn = (policy) => policy.match(/script-src 'self' 'nonce-([^']+)'/)?.[1];

  it('gives each page view its own nonce, in the policy and to the page', async () => {
    const [first, second] = await Promise.all([visit(), visit()]);
    const nonce = nonceIn(first.headers.get('Content-Security-Policy'));
    expect(nonce).toMatch(/^[A-Za-z0-9+/=_-]{22,}$/);
    expect(first.headers.get('x-middleware-request-x-nonce')).toBe(nonce);
    expect(nonceIn(first.headers.get('x-middleware-request-content-security-policy'))).toBe(nonce);
    expect(nonceIn(second.headers.get('Content-Security-Policy'))).not.toBe(nonce);
  });

  it('ignores a nonce sent by the client', async () => {
    const response = await visit({ 'x-nonce': 'chosen-by-attacker' });
    expect(response.headers.get('x-middleware-request-x-nonce')).not.toBe('chosen-by-attacker');
  });
});

describe('proxy', () => {
  it('runs on every page, and skips only the API and static files', () => {
    expect(config.matcher).toEqual(['/((?!api|_next/static|_next/image|favicon.ico).*)']);
  });

  it('keeps the renewed session cookie out of scripts, plain HTTP and cross-site requests', async () => {
    vi.stubEnv('AUTH_SECRET', 'test-only-session-signing-secret');
    const session = await signToken({
      identity: 'people-role',
      user: { id: 1 },
      version: 1,
      startedAt: Date.now(),
      expires: new Date(Date.now() + 60_000).toISOString()
    });
    const response = await proxy(
      new NextRequest('https://app.example.test/dashboard', { headers: { cookie: `session=${session}` } })
    );
    expect(response.cookies.get('session')).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax' });
    expect(response.cookies.get('session').value).not.toBe('');
  });
});
