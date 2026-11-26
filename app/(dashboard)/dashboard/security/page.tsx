'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Lock, Trash2, Loader2 } from 'lucide-react';
import { useActionState, useEffect, useState } from 'react';
import { updatePassword, deleteAccount } from '@/app/(login)/actions';
import { useTranslations } from 'next-intl';
import { hasValidPasswordLength, PASSWORD_MAX_INPUT_LENGTH } from '@/lib/auth/password-policy';
import { PasswordGuidance } from '@/src/components/password-guidance';
import { PasswordInput } from '@/src/components/password-input';

type PasswordState = {
  error?: string;
  success?: string;
};

type DeleteState = {
  error?: string;
  success?: string;
};

export default function SecurityPage() {
  const t = useTranslations('Security');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [passwordState, passwordAction, isPasswordPending] = useActionState<
    PasswordState,
    FormData
  >(updatePassword, {});

  const [deleteState, deleteAction, isDeletePending] = useActionState<
    DeleteState,
    FormData
  >(deleteAccount, {});

  useEffect(() => {
    if (passwordState.success) {
      setNewPassword('');
      setConfirmation('');
    }
  }, [passwordState]);

  return (
    <section className="flex-1 p-4 lg:p-8">
      <h1 className="text-lg lg:text-2xl font-medium bold text-gray-900 dark:text-foreground mb-6">
        {t('title')}
      </h1>
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>{t('password')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" action={passwordAction}>
            <div>
              <Label htmlFor="current-password" className="mb-2">
                {t('currentPassword')}
              </Label>
              <Input
                id="current-password"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
                minLength={8}
                maxLength={PASSWORD_MAX_INPUT_LENGTH}
              />
            </div>
            <div>
              <Label htmlFor="new-password" className="mb-2">
                {t('newPassword')}
              </Label>
              <PasswordInput
                id="new-password"
                name="newPassword"
                fieldLabel={t('newPassword')}
                autoComplete="new-password"
                required
                maxLength={PASSWORD_MAX_INPUT_LENGTH}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                aria-describedby="change-password-rules"
              />
            </div>
            <div>
              <Label htmlFor="confirm-password" className="mb-2">
                {t('confirmNewPassword')}
              </Label>
              <PasswordInput
                id="confirm-password"
                name="confirmPassword"
                fieldLabel={t('confirmNewPassword')}
                autoComplete="new-password"
                required
                maxLength={PASSWORD_MAX_INPUT_LENGTH}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                aria-describedby="change-password-rules"
              />
            </div>
            <PasswordGuidance id="change-password-rules" password={newPassword} confirmation={confirmation} />
            {passwordState.error && (
              <p role="alert" className="text-red-500 text-sm">{passwordState.error}</p>
            )}
            {passwordState.success && (
              <p className="text-green-500 text-sm">{passwordState.success}</p>
            )}
            <Button
              type="submit"
              className="bg-orange-500 hover:bg-orange-600 text-white"
              disabled={isPasswordPending || !hasValidPasswordLength(newPassword) || newPassword !== confirmation}
            >
              {isPasswordPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('updating')}
                </>
              ) : (
                <>
                  <Lock className="mr-2 h-4 w-4" />
                  {t('updatePassword')}
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('deleteAccount')}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500 dark:text-muted-foreground mb-4">
            {t('deleteWarning')}
          </p>
          <form action={deleteAction} className="space-y-4">
            <div>
              <Label htmlFor="delete-password" className="mb-2">
                {t('confirmPassword')}
              </Label>
              <Input
                id="delete-password"
                name="password"
                type="password"
                required
                minLength={8}
                maxLength={PASSWORD_MAX_INPUT_LENGTH}
              />
            </div>
            {deleteState.error && (
              <p className="text-red-500 text-sm">{deleteState.error}</p>
            )}
            <Button
              type="submit"
              variant="destructive"
              className="bg-red-600 hover:bg-red-700"
              disabled={isDeletePending}
            >
              {isDeletePending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('deleting')}
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" />
                  {t('deleteAccount')}
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
