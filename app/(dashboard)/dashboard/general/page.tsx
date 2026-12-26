'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';
import { updateAccount } from '@/app/(login)/actions';
import type { PublicUser } from '@/lib/db/schema';
import useSWR, { useSWRConfig } from 'swr';
import { apiFetcher } from '@/lib/api/fetcher';
import { Suspense } from 'react';
import { useTranslations } from 'next-intl';

type ActionState = {
  error?: string;
  success?: string;
};

type AccountFormProps = {
  nameValue?: string;
  emailValue?: string;
};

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
        />
      </div>
    </>
  );
}

function AccountFormWithData() {
  const { data: user } = useSWR<PublicUser>('/api/user', apiFetcher);
  return (
    <AccountForm
      nameValue={user?.name ?? ''}
      emailValue={user?.email ?? ''}
    />
  );
}

function useAccountForm() {
  const { mutate } = useSWRConfig();
  return useActionState<ActionState, FormData>(async (state, formData) => {
    const result = await updateAccount(state, formData);
    if ('success' in result && result.success) await mutate('/api/user');
    return result;
  }, {});
}

export default function GeneralPage() {
  const t = useTranslations('General');
  const [state, formAction, isPending] = useAccountForm();

  return (
    <section className="flex-1 p-4 lg:p-8">
      <h1 className="text-lg lg:text-2xl font-medium text-heading mb-6">
        {t('title')}
      </h1>

      <Card>
        <CardHeader>
          <CardTitle>{t('accountInformation')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" action={formAction}>
            <Suspense fallback={<AccountForm />}>
              <AccountFormWithData />
            </Suspense>
            {state.error && (
              <p className="text-danger text-sm">{state.error}</p>
            )}
            {state.success && (
              <p className="text-success text-sm">{state.success}</p>
            )}
            <Button
              type="submit"
              className="bg-brand-500 hover:bg-brand-600 text-white"
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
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
