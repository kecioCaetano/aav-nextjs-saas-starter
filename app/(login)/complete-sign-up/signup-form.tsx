'use client';

import { useActionState, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { completeSignUp } from '../actions';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import type { ActionState } from '@/lib/auth/middleware';
import { hasValidPasswordLength, PASSWORD_MAX_INPUT_LENGTH } from '@/lib/auth/password-policy';
import { PasswordGuidance } from '@/components/password/password-guidance';
import { PasswordInput } from '@/components/password/password-input';

export function CompleteSignupForm() {
  const t = useTranslations('SignupVerification');
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [state, action, pending] = useActionState<ActionState, FormData>(completeSignUp, {});

  useEffect(() => {
    const readToken = () => setToken(window.location.hash.slice(1));
    readToken();
    window.addEventListener('hashchange', readToken);
    return () => window.removeEventListener('hashchange', readToken);
  }, []);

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
      {(state.error || (token !== null && !/^[a-f0-9]{64}$/.test(token))) && (
        <p role="alert" className="text-danger">{state.error || t('invalidLink')}</p>
      )}
      <Button type="submit" disabled={pending || !token || !/^[a-f0-9]{64}$/.test(token) ||
        !hasValidPasswordLength(password) || password !== confirmation}>
        {pending ? t('loading') : t('submit')}
      </Button>
    </form>
  );
}
