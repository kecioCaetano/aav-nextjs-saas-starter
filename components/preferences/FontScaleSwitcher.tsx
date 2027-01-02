'use client';

import { useTranslations } from 'next-intl';
import { PreferenceSelect } from '@/components/preferences/PreferenceSelect';
import { usePreferenceSave } from '@/hooks/use-preference-save';
import { setFontScale } from '@/src/font-scale/actions';
import { useFontScale } from '@/src/font-scale/FontScaleProvider';

export function FontScaleSwitcher() {
  const scale = useFontScale();
  const t = useTranslations('FontScale');
  const { isPending, hasError, save } = usePreferenceSave();

  return (
    <div>
      <PreferenceSelect
        aria-label={t('label')}
        value={scale}
        disabled={isPending}
        onChange={({ target: { value } }) => save(() => setFontScale(value))}
      >
        <option value="normal">{t('normal')}</option>
        <option value="large">{t('large')}</option>
        <option value="extra-large">{t('extraLarge')}</option>
      </PreferenceSelect>
      {!!hasError && <p role="alert" className="text-sm text-danger">{t('error')}</p>}
    </div>
  );
}
