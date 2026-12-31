import { Loader2, PlusCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { EMAIL_MAX_LENGTH } from '@/lib/auth/constants';
import type { ActionState } from '@/lib/auth/middleware';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type InviteEmailFieldProps = { disabled: boolean };

function InviteEmailField({ disabled }: InviteEmailFieldProps) {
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
        maxLength={EMAIL_MAX_LENGTH}
        disabled={disabled}
      />
    </div>
  );
}

type InviteSubmitButtonProps = { isPending: boolean; disabled: boolean };

function InviteSubmitButton({ isPending, disabled }: InviteSubmitButtonProps) {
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

type InviteFormProps = {
  isLeader: boolean;
  state: ActionState;
  action: (formData: FormData) => void;
  isPending: boolean;
};

export function InviteForm({
  isLeader,
  state,
  action,
  isPending
}: InviteFormProps) {
  const t = useTranslations('Team');

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('invite')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          <InviteEmailField disabled={!isLeader} />
          {!!state?.error && (
            <p className="text-danger">{state.error}</p>
          )}
          {!!state?.success && (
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
