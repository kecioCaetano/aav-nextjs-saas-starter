'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import {
  hasValidPasswordLength,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH
} from '@/lib/auth/password-policy';
import { estimatePasswordStrength } from '@/lib/auth/password-strength';

const strengthColors = [
  'bg-red-600',
  'bg-brand-500',
  'bg-yellow-500',
  'bg-blue-600',
  'bg-green-600'
];

type PasswordGuidanceProps = {
  id: string;
  password: string;
  confirmation: string;
};

export function PasswordGuidance({
  id,
  password,
  confirmation
}: PasswordGuidanceProps) {
  const t = useTranslations('PasswordPolicy');
  const lengthValid = hasValidPasswordLength(password);
  const matches = !!password && password === confirmation;
  const strength = useMemo(() => estimatePasswordStrength(password), [password]);
  const strengthText = strength === null ? t('strengthNotRated') : t(`strength${strength}`);

  return (
    <div id={id} className="space-y-1 text-sm text-muted-foreground" aria-live="polite">
      <p>{t('strength')}: <span className="font-medium text-foreground">{strengthText}</span></p>
      <div
        role="meter"
        aria-label={t('strength')}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={strength === null ? 0 : strength + 1}
        aria-valuetext={strengthText}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={`h-full w-full rounded-full transition-[transform,background-color] ${strength === null ? '' : strengthColors[strength]}`}
          style={{ transform: `translateX(-${strength === null ? 100 : 100 - (strength + 1) * 20}%)` }}
        />
      </div>
      <p>{t('strengthHint')}</p>
      <p>{t('title')}</p>
      <ul className="list-disc pl-5">
        <li>{t(lengthValid ? 'met' : 'notMet')}: {t('length', { min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH })}</li>
        <li>{t(matches ? 'met' : 'notMet')}: {t('match')}</li>
        <li>{t('commonCheck')}</li>
      </ul>
      <p>{t('guidance')}</p>
    </div>
  );
}
