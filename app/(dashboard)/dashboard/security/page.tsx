'use client';

import { startTransition, useActionState } from 'react';
import type { ComponentProps } from 'react';
import { Lock, Trash2, Loader2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { updatePassword, deleteAccount } from '@/app/(login)/actions';
import type { ActionState } from '@/lib/auth/middleware';
import { usePasswordConfirmation } from '@/hooks/use-password-confirmation';
import { PASSWORD_MAX_INPUT_LENGTH } from '@/lib/auth/password-policy';
import { PasswordGuidance } from '@/components/password/PasswordGuidance';
import { PasswordInput } from '@/components/password/PasswordInput';

type PasswordFieldProps = {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
};

function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
}: PasswordFieldProps) {
  return (
    <div>
      <Label htmlFor={id} className="mb-2">
        {label}
      </Label>
      <PasswordInput
        id={id}
        name={name}
        fieldLabel={label}
        autoComplete="new-password"
        required
        maxLength={PASSWORD_MAX_INPUT_LENGTH}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby="change-password-rules"
      />
    </div>
  );
}

type PendingButtonProps = {
  isPending: boolean;
  pendingLabel: string;
  label: string;
  icon: LucideIcon;
} & ComponentProps<typeof Button>;

function PendingButton({
  isPending,
  pendingLabel,
  label,
  icon: Icon,
  ...buttonProps
}: PendingButtonProps) {
  return (
    <Button type="submit" {...buttonProps}>
      {isPending ? (
        <>
          <Loader2 className="animate-spin" />
          {pendingLabel}
        </>
      ) : (
        <>
          <Icon />
          {label}
        </>
      )}
    </Button>
  );
}

type PasswordFormFieldsProps = {
  newPassword: string;
  confirmation: string;
  onNewPasswordChange: (value: string) => void;
  onConfirmationChange: (value: string) => void;
};

function PasswordFormFields({
  newPassword,
  confirmation,
  onNewPasswordChange,
  onConfirmationChange,
}: PasswordFormFieldsProps) {
  const t = useTranslations('Security');
  return (
    <>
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
      <PasswordField
        id="new-password"
        name="newPassword"
        label={t('newPassword')}
        value={newPassword}
        onChange={onNewPasswordChange}
      />
      <PasswordField
        id="confirm-password"
        name="confirmPassword"
        label={t('confirmNewPassword')}
        value={confirmation}
        onChange={onConfirmationChange}
      />
      <PasswordGuidance id="change-password-rules" password={newPassword} confirmation={confirmation} />
    </>
  );
}

function ChangePasswordCard() {
  const t = useTranslations('Security');
  const { password, confirmation, setPassword, setConfirmation, isValid } = usePasswordConfirmation();
  const [passwordState, passwordAction, isPasswordPending] = useActionState<
    ActionState,
    FormData
  >(async (state, formData) => {
    const result: ActionState = await updatePassword(state, formData);
    if (result.success) {
      // After an await, only a transition keeps this in step with the success message.
      startTransition(() => {
        setPassword('');
        setConfirmation('');
      });
    }
    return result;
  }, {});

  return (
    <Card className="mb-12">
      <CardHeader>
        <CardTitle>{t('password')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="max-w-lg space-y-5" action={passwordAction}>
          <PasswordFormFields
            newPassword={password}
            confirmation={confirmation}
            onNewPasswordChange={setPassword}
            onConfirmationChange={setConfirmation}
          />
          {!!passwordState.error && (
            <p role="alert" className="text-danger text-sm">{passwordState.error}</p>
          )}
          {!!passwordState.success && (
            <p className="text-success text-sm">{passwordState.success}</p>
          )}
          <PendingButton
            disabled={isPasswordPending || !isValid}
            isPending={isPasswordPending}
            pendingLabel={t('updating')}
            label={t('updatePassword')}
            icon={Lock}
          />
        </form>
      </CardContent>
    </Card>
  );
}

function DeleteAccountCard() {
  const t = useTranslations('Security');
  const [deleteState, deleteAction, isDeletePending] = useActionState<
    ActionState,
    FormData
  >(deleteAccount, {});

  return (
    <Card tone="danger">
      <CardHeader>
        <CardTitle className="text-danger">{t('deleteAccount')}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-body-copy mb-5">
          {t('deleteWarning')}
        </p>
        <form action={deleteAction} className="max-w-lg space-y-5">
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
          {!!deleteState.error && (
            <p className="text-danger text-sm">{deleteState.error}</p>
          )}
          <PendingButton
            variant="destructive"
            disabled={isDeletePending}
            isPending={isDeletePending}
            pendingLabel={t('deleting')}
            label={t('deleteAccount')}
            icon={Trash2}
          />
        </form>
      </CardContent>
    </Card>
  );
}

export default function SecurityPage() {
  const t = useTranslations('Security');

  return (
    <section className="flex-1 p-4 lg:p-8">
      <h1 className="title-page mb-6 lg:mb-8">
        {t('title')}
      </h1>
      <ChangePasswordCard />
      <DeleteAccountCard />
    </section>
  );
}
