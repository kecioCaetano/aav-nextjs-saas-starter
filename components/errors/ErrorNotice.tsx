import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

type ErrorNoticeProps = { onRetry: () => void };

/** Leaves out the error's own message, which can hold internal details. */
export function ErrorNotice({ onRetry }: ErrorNoticeProps) {
  const t = useTranslations('ErrorPage');
  return (
    <div role="alert" className="space-y-4">
      <p className="text-base text-body-copy">{t('description')}</p>
      <Button type="button" variant="outline" onClick={onRetry}>
        {t('retry')}
      </Button>
    </div>
  );
}
