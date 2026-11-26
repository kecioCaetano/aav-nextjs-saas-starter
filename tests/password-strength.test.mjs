import { describe, expect, it } from 'vitest';
import { estimatePasswordStrength } from '../lib/auth/password-strength';

describe('password strength estimate', () => {
  it('distinguishes weak passwords from a stronger passphrase', () => {
    expect(estimatePasswordStrength('password')).toBe(0);
    expect(estimatePasswordStrength('password123456789')).toBeLessThanOrEqual(1);
    expect(estimatePasswordStrength('correct horse battery staple')).toBeGreaterThanOrEqual(3);
  });

  it('normalizes and evaluates the entire supported Unicode password', () => {
    expect(estimatePasswordStrength('e\u0301'.repeat(15)))
      .toBe(estimatePasswordStrength('é'.repeat(15)));
    expect(estimatePasswordStrength('😀'.repeat(128))).not.toBeNull();
  });

  it('does not rate empty, malformed or over-limit passwords', () => {
    expect(estimatePasswordStrength('')).toBeNull();
    expect(estimatePasswordStrength('\ud800')).toBeNull();
    expect(estimatePasswordStrength('😀'.repeat(129))).toBeNull();
  });
});
