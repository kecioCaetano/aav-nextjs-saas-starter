import { describe, expect, it } from 'vitest';
import { hash as bcryptHash } from 'bcryptjs';
import { hasValidPasswordLength, passwordLength } from '../lib/auth/password-policy';
import { comparePasswords, DECOY_PASSWORD_HASH, hashPassword, newPasswordError } from '../lib/auth/password';

describe('decoy password hash', () => {
  it('costs as much to check as a new hash', async () => {
    const parameters = (hash) => hash.split('$').slice(0, 4);
    expect(parameters(DECOY_PASSWORD_HASH)).toEqual(parameters(await hashPassword('a good long passphrase')));
  });
});

describe('new password policy', () => {
  it('counts normalized Unicode code points and enforces both boundaries', () => {
    expect(hasValidPasswordLength('a'.repeat(14))).toBe(false);
    expect(hasValidPasswordLength('a'.repeat(15))).toBe(true);
    expect(hasValidPasswordLength('😀'.repeat(128))).toBe(true);
    expect(hasValidPasswordLength('😀'.repeat(129))).toBe(false);
    expect(passwordLength('e\u0301'.repeat(15))).toBe(15);
    expect(hasValidPasswordLength('\ud800'.repeat(15))).toBe(false);
  });

  it('checks confirmation and full common or account-specific passwords', () => {
    const email = 'long-user-name@example.test';
    expect(newPasswordError('short', 'short', email)).toBe('passwordLength');
    expect(newPasswordError('a good long passphrase', 'different passphrase', email)).toBe('passwordMismatch');
    expect(newPasswordError('123456789012345', '123456789012345', email)).toBe('passwordTooCommon');
    expect(newPasswordError('a'.repeat(15), 'a'.repeat(15), email)).toBe('passwordTooCommon');
    expect(newPasswordError('password123456789', 'password123456789', email)).toBe('passwordTooCommon');
    expect(newPasswordError(email, email, email)).toBe('passwordTooCommon');
    expect(newPasswordError('example-domain.test', 'example-domain.test', 'user@example-domain.test'))
      .toBe('passwordTooCommon');
    expect(newPasswordError('a good long passphrase', 'a good long passphrase', email)).toBeNull();
  });
});

describe('password hashing', () => {
  it('hashes the full password using Argon2id and normalizes Unicode', async () => {
    const password = '😀'.repeat(30) + 'e\u0301' + ' ending';
    const stored = await hashPassword(password);
    expect(stored).toMatch(/^\$argon2id\$/);
    expect(await comparePasswords(password.normalize('NFC'), stored)).toBe(true);
    expect(await comparePasswords('😀'.repeat(30) + 'e\u0301' + ' changed', stored)).toBe(false);
  });

  it('retains existing bcrypt verification without reinterpreting its bytes', async () => {
    const password = 'a'.repeat(72) + 'legacy-suffix';
    const stored = await bcryptHash(password, 10);
    expect(await comparePasswords(password, stored)).toBe(true);
    expect(await comparePasswords('wrong-password', stored)).toBe(false);
    expect(await comparePasswords('a'.repeat(72) + 'different-suffix', stored)).toBe(true);
    expect(await comparePasswords('a'.repeat(101), stored)).toBe(false);
  });
});
