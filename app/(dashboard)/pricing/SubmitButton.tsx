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
      variant="outline"
      className="w-full rounded-sm"
    >
      {isPending ? (
        <>
          <Loader2 className="animate-spin mr-2 h-4 w-4" />
          {t('loading')}
        </>
      ) : (
        <>
          {t('getStarted')}
          <ArrowRight className="ml-2 h-4 w-4" />
        </>
      )}
    </Button>
  );
}
