import { describe, expect, it } from 'vitest';
import { securityHeaders } from '../lib/security-headers';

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
});
