'use client';

import { useTranslations } from 'next-intl';
import { usePreferenceSave } from '@/hooks/use-preference-save';
import { setFontScale } from '@/src/font-scale/actions';
import { useFontScale } from '@/src/font-scale/FontScaleProvider';

export function FontScaleSwitcher() {
  const scale = useFontScale();
  const t = useTranslations('FontScale');
  const { isPending, hasError, save } = usePreferenceSave();

  return (
    <div>
      <select
        aria-label={t('label')}
        value={scale}
        disabled={isPending}
        onChange={({ target: { value } }) => save(() => setFontScale(value))}
        className="bg-neutral-100 dark:bg-neutral-800 text-sm font-medium border border-neutral-300 dark:border-neutral-700 rounded-md py-1.5 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
      >
        <option value="normal">{t('normal')}</option>
        <option value="large">{t('large')}</option>
        <option value="extra-large">{t('extraLarge')}</option>
      </select>
      {!!hasError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
    </div>
  );
}
