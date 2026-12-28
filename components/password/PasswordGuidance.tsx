import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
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
  const isLengthValid = hasValidPasswordLength(password);
  const hasMatch = !!password && password === confirmation;
  const strength = useMemo(() => estimatePasswordStrength(password), [password]);
  const strengthText = strength === null ? t('strengthNotRated') : t(`strength${strength}`);
  const score = strength === null ? 0 : strength + 1;
  const meterColor = strength === null ? '' : strengthColors[strength];

  return (
    <div id={id} className="space-y-1 text-sm text-muted-foreground" aria-live="polite">
      <p>{t('strength')}: <span className="font-medium text-foreground">{strengthText}</span></p>
      <div
        role="meter"
        aria-label={t('strength')}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={score}
        aria-valuetext={strengthText}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={`h-full w-full rounded-full transition-[transform,background-color] ${meterColor}`}
          style={{ transform: `translateX(-${100 - score * 20}%)` }}
        />
      </div>
      <p>{t('strengthHint')}</p>
      <p>{t('title')}</p>
      <ul className="list-disc pl-5">
        <li>{t(isLengthValid ? 'met' : 'notMet')}: {t('length', { min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH })}</li>
        <li>{t(hasMatch ? 'met' : 'notMet')}: {t('match')}</li>
        <li>{t('commonCheck')}</li>
      </ul>
      <p>{t('guidance')}</p>
    </div>
  );
}
