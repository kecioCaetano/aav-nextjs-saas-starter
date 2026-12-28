'use client';

import { useActionState, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import type { ActionState } from '@/lib/auth/middleware';
import { usePasswordConfirmation } from '@/hooks/use-password-confirmation';
import { PASSWORD_MAX_INPUT_LENGTH } from '@/lib/auth/password-policy';
import { PasswordGuidance } from '@/components/password/PasswordGuidance';
import { PasswordInput } from '@/components/password/PasswordInput';
import { completeSignUp } from '../actions';

const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

export function CompleteSignupForm() {
  const t = useTranslations('SignupVerification');
  const [token, setToken] = useState<string | null>(null);
  const { password, confirmation, setPassword, setConfirmation, isValid } = usePasswordConfirmation();
  const [state, action, isPending] = useActionState<ActionState, FormData>(completeSignUp, {});

  useEffect(() => {
    const readToken = () => setToken(window.location.hash.slice(1));
    readToken();
    window.addEventListener('hashchange', readToken);
    return () => window.removeEventListener('hashchange', readToken);
  }, []);

  const isTokenValid = token !== null && TOKEN_PATTERN.test(token);
  const linkError = token === null || isTokenValid ? undefined : t('invalidLink');
  const error = state.error || linkError;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token ?? ''} />
      <div>
        <Label htmlFor="password">{t('password')}</Label>
        <PasswordInput id="password" name="password" fieldLabel={t('password')} autoComplete="new-password"
          required maxLength={PASSWORD_MAX_INPUT_LENGTH} value={password}
          onChange={(event) => setPassword(event.target.value)} aria-describedby="signup-password-rules" />
      </div>
      <div>
        <Label htmlFor="confirm-password">{t('confirmPassword')}</Label>
        <PasswordInput id="confirm-password" name="confirmPassword" fieldLabel={t('confirmPassword')} autoComplete="new-password"
          required maxLength={PASSWORD_MAX_INPUT_LENGTH} value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)} aria-describedby="signup-password-rules" />
      </div>
      <PasswordGuidance id="signup-password-rules" password={password} confirmation={confirmation} />
      {!!error && <p role="alert" className="text-danger">{error}</p>}
      <Button type="submit" disabled={isPending || !isTokenValid || !isValid}>
        {isPending ? t('loading') : t('submit')}
      </Button>
    </form>
  );
}
