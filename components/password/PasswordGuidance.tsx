import type { ReactNode } from 'react';
import { Check, Minus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  hasValidPasswordLength,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH
} from '@/lib/auth/password-policy';
import { usePasswordStrength } from './use-password-strength';

// The length of the bar tells apart the levels that share a color.
const strengthColors = ['bg-danger', 'bg-danger', 'bg-warning', 'bg-success', 'bg-success'];

type RequirementProps = { isMet: boolean; children: ReactNode };

function Requirement({ isMet, children }: RequirementProps) {
  const t = useTranslations('PasswordPolicy');
  const Icon = isMet ? Check : Minus;
  return (
    <li className="flex gap-2">
      <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${isMet ? 'text-success' : 'text-hint'}`} />
      <span>{t(isMet ? 'met' : 'notMet')}: {children}</span>
    </li>
  );
}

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
  const strength = usePasswordStrength(password);
  const strengthText = strength === null ? t('strengthNotRated') : t(`strength${strength}`);
  const score = strength === null ? 0 : strength + 1;
  const meterColor = strength === null ? '' : strengthColors[strength];

  return (
    <div id={id} className="space-y-4 border-l-2 border-field-border pl-4 text-sm text-body-copy" aria-live="polite">
      <div className="space-y-2">
        <p>{t('strength')}: <span className="font-semibold text-heading">{strengthText}</span></p>
        <div
          role="meter"
          aria-label={t('strength')}
          aria-valuemin={0}
          aria-valuemax={5}
          aria-valuenow={score}
          aria-valuetext={strengthText}
          className="h-1.5 w-full overflow-hidden bg-accent"
        >
          <div
            className={`h-full w-full transition-[transform,background-color] duration-panel ${meterColor}`}
            style={{ transform: `translateX(-${100 - score * 20}%)` }}
          />
        </div>
        <p className="text-hint">{t('strengthHint')}</p>
      </div>
      <div className="space-y-2">
        <p className="font-semibold text-heading">{t('title')}</p>
        <ul className="space-y-1">
          <Requirement isMet={isLengthValid}>
            {t('length', { min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH })}
          </Requirement>
          <Requirement isMet={hasMatch}>{t('match')}</Requirement>
        </ul>
        <p>{t('commonCheck')}</p>
        <p>{t('guidance')}</p>
      </div>
    </div>
  );
}
