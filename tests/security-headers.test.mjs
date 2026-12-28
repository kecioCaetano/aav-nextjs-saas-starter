import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { securityHeaders } from '../lib/security-headers';
import { proxy } from '../proxy';

const valueOf = (environment, key) =>
  securityHeaders(environment).find((header) => header.key === key)?.value;

describe('security headers', () => {
  it('allows eval only in development', () => {
    expect(valueOf('development', 'Content-Security-Policy')).toContain("'unsafe-eval'");
    expect(valueOf('production', 'Content-Security-Policy')).not.toContain("'unsafe-eval'");
  });

  it('requires HTTPS only in production', () => {
    expect(valueOf('production', 'Strict-Transport-Security')).toBe('max-age=31536000');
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
