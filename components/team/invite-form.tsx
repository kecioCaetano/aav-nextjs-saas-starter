'use client';

import { Loader2, PlusCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function InviteEmailField({ disabled }: { disabled: boolean }) {
  const t = useTranslations('Team');
  return (
    <div>
      <Label htmlFor="email" className="mb-2">
        {t('email')}
      </Label>
      <Input
        id="email"
        name="email"
        type="email"
        placeholder={t('emailPlaceholder')}
        required
        disabled={disabled}
      />
    </div>
  );
}

function InviteSubmitButton({ isPending, disabled }: { isPending: boolean; disabled: boolean }) {
  const t = useTranslations('Team');
  return (
    <Button
      type="submit"
      className="bg-brand-500 hover:bg-brand-600 text-white"
      disabled={isPending || disabled}
    >
      {isPending ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {t('inviting')}
        </>
      ) : (
        <>
          <PlusCircle className="mr-2 h-4 w-4" />
          {t('inviteMember')}
        </>
      )}
    </Button>
  );
}

export function InviteForm({
  isLeader,
  state,
  action,
  isPending
}: {
  isLeader: boolean;
  state: { error?: string; success?: string };
  action: (formData: FormData) => void;
  isPending: boolean;
}) {
  const t = useTranslations('Team');

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('invite')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          <InviteEmailField disabled={!isLeader} />
          {state?.error && (
            <p className="text-danger">{state.error}</p>
          )}
          {state?.success && (
            <p className="text-success">{state.success}</p>
          )}
          <InviteSubmitButton isPending={isPending} disabled={!isLeader} />
        </form>
      </CardContent>
      {!isLeader && (
        <CardFooter>
          <p className="text-sm text-muted-foreground">
            {t('ownerRequired')}
          </p>
        </CardFooter>
      )}
    </Card>
  );
}
