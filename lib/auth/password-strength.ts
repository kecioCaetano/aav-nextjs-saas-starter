import { ZxcvbnFactory, type Score } from '@zxcvbn-ts/core';
import { adjacencyGraphs, dictionary as commonDictionary } from '@zxcvbn-ts/language-common';
import { dictionary as englishDictionary, translations } from '@zxcvbn-ts/language-en';
import { PASSWORD_MAX_LENGTH } from './password-policy';

const estimator = new ZxcvbnFactory({
  dictionary: { ...commonDictionary, ...englishDictionary },
  graphs: adjacencyGraphs,
  translations
});

export function estimatePasswordStrength(password: string): Score | null {
  if (!password || !password.isWellFormed()) return null;

  const normalized = password.normalize('NFC');
  if (Array.from(normalized).length > PASSWORD_MAX_LENGTH) return null;

  return estimator.check(normalized).score;
}
