import { hash, verify } from '@node-rs/argon2';
import { compare } from 'bcryptjs';
import { dictionary } from '@zxcvbn-ts/language-common';
import { hasValidPasswordLength, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from './password-policy';

const commonPasswords = new Set(
  dictionary['passwords-common'].map((password) => password.normalize('NFC').toLowerCase())
);
const expectedPasswords = new Set([
  '123456789012345',
  'passwordpassword',
  'password12345678',
  'password123456789',
  'iloveyouiloveyou',
  'qwertyuiopasdfgh',
  'prollersolution'
]);

for (const character of 'abcdefghijklmnopqrstuvwxyz0123456789') {
  for (let length = PASSWORD_MIN_LENGTH; length <= PASSWORD_MAX_LENGTH; length++) {
    expectedPasswords.add(character.repeat(length));
  }
}
for (const sequence of ['1234567890', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiop']) {
  for (let length = PASSWORD_MIN_LENGTH; length <= PASSWORD_MAX_LENGTH; length++) {
    expectedPasswords.add(sequence.repeat(Math.ceil(length / sequence.length)).slice(0, length));
  }
}

export function isCommonPassword(password: string, email: string): boolean {
  const candidate = password.normalize('NFC').toLowerCase();
  const normalizedEmail = email.normalize('NFC').toLowerCase();
  const [localPart, domain] = normalizedEmail.split('@');
  return commonPasswords.has(candidate) || expectedPasswords.has(candidate) ||
    candidate === normalizedEmail || candidate === localPart || candidate === domain;
}

export function newPasswordError(
  password: string,
  confirmation: string,
  email: string
): 'passwordLength' | 'passwordMismatch' | 'passwordTooCommon' | null {
  if (!hasValidPasswordLength(password)) return 'passwordLength';
  if (password !== confirmation) return 'passwordMismatch';
  if (isCommonPassword(password, email)) return 'passwordTooCommon';
  return null;
}

/** Hash of a discarded random value, with the same cost as `hashPassword`; it matches no password. */
export const DECOY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$pB9EvSfNrej5Ele0kAUazg$DdKlD+9rHdEpw7tLp2t5rJAF6anQbKMhXcwta6rDOZc';

export async function hashPassword(password: string): Promise<string> {
  return hash(password.normalize('NFC'), {
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1
  });
}

export async function comparePasswords(password: string, hashValue: string): Promise<boolean> {
  if (hashValue.startsWith('$argon2id$')) {
    return verify(hashValue, password.normalize('NFC'));
  }
  if (/^\$2[aby]\$/.test(hashValue)) {
    if (password.length > 100) return false;
    return compare(password, hashValue);
  }
  throw new Error('Unsupported password hash format');
}
