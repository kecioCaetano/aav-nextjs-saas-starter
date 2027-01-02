'use client';

import { ArrowRight, Loader2 } from 'lucide-react';
import { useFormStatus } from 'react-dom';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

export function SubmitButton() {
  const t = useTranslations('Pricing');
  const { pending: isPending } = useFormStatus();

  return (
    <Button
      type="submit"
      disabled={isPending}
      size="lg"
      className="w-full"
    >
      {isPending ? (
        <>
          <Loader2 className="animate-spin" />
          {t('loading')}
        </>
      ) : (
        <>
          {t('getStarted')}
          <ArrowRight className="size-4" />
        </>
      )}
    </Button>
  );
}
