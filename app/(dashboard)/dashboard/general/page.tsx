'use client';

import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { updateAccount } from '@/app/(login)/actions';
import { useRevalidatingAction } from '@/hooks/use-revalidating-action';
import { useUser } from '@/hooks/use-user';
import { PasswordInput } from '@/components/password/PasswordInput';
import { EMAIL_MAX_LENGTH, NAME_MAX_LENGTH } from '@/lib/auth/constants';
import { PASSWORD_MAX_INPUT_LENGTH } from '@/lib/auth/password-policy';

type AccountFormProps = {
  nameValue?: string;
  emailValue?: string;
};

function CurrentPasswordField() {
  const t = useTranslations('General');
  return (
    <div>
      <Label htmlFor="current-password" className="mb-2">
        {t('currentPassword')}
      </Label>
      <PasswordInput
        id="current-password"
        name="currentPassword"
        fieldLabel={t('currentPassword')}
        autoComplete="current-password"
        maxLength={PASSWORD_MAX_INPUT_LENGTH}
        aria-describedby="current-password-hint"
      />
      <p id="current-password-hint" className="mt-2 text-sm text-hint">
        {t('currentPasswordHint')}
      </p>
    </div>
  );
}

function AccountForm({
  nameValue = '',
  emailValue = ''
}: AccountFormProps) {
  const t = useTranslations('General');
  return (
    <>
      <div>
        <Label htmlFor="name" className="mb-2">
          {t('name')}
        </Label>
        <Input
          id="name"
          name="name"
          placeholder={t('namePlaceholder')}
          defaultValue={nameValue}
          required
          maxLength={NAME_MAX_LENGTH}
        />
      </div>
      <div>
        <Label htmlFor="email" className="mb-2">
          {t('email')}
        </Label>
        <Input
          id="email"
          name="email"
          type="email"
          placeholder={t('emailPlaceholder')}
          defaultValue={emailValue}
          required
          maxLength={EMAIL_MAX_LENGTH}
        />
      </div>
      <CurrentPasswordField />
    </>
  );
}

function AccountFormWithData() {
  const { data: user } = useUser();
  return (
    <AccountForm
      nameValue={user?.name ?? ''}
      emailValue={user?.email ?? ''}
    />
  );
}

export default function GeneralPage() {
  const t = useTranslations('General');
  const [state, formAction, isPending] = useRevalidatingAction(updateAccount, '/api/user');

  return (
    <section className="flex-1 p-4 lg:p-8">
      <h1 className="title-page mb-6 lg:mb-8">
        {t('title')}
      </h1>

      <Card>
        <CardHeader>
          <CardTitle>{t('accountInformation')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="max-w-lg space-y-5" action={formAction}>
            <Suspense fallback={<AccountForm />}>
              <AccountFormWithData />
            </Suspense>
            {!!state.error && (
              <p className="text-danger text-sm">{state.error}</p>
            )}
            {!!state.success && (
              <p className="text-success text-sm">{state.success}</p>
            )}
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  {t('saving')}
                </>
              ) : (
                t('save')
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
