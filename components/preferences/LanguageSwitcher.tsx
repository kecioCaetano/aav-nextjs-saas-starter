"use client";

import { useLocale, useTranslations } from "next-intl";
import { PreferenceSelect } from "@/components/preferences/PreferenceSelect";
import { usePreferenceSave } from "@/hooks/use-preference-save";
import { setLocale } from "@/src/i18n/actions";

export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations("LanguageSwitcher");
  const { isPending, hasError, save } = usePreferenceSave();

  return (
    <div>
      <PreferenceSelect
        value={locale}
        onChange={({ target: { value } }) => save(() => setLocale(value))}
        disabled={isPending}
        aria-label={t("label")}
      >
        <option value="pt">🇧🇷 Portuguese</option>
        <option value="en">🇺🇸 English</option>
        <option value="es">🇪🇸 Spanish</option>
      </PreferenceSelect>
      {!!hasError && (
        <p role="alert" className="text-sm text-danger">
          {t("error")}
        </p>
      )}
    </div>
  );
}
