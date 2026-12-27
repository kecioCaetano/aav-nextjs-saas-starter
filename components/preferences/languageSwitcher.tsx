"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePreferenceSave } from "@/hooks/use-preference-save";
import { setLocale } from "@/src/i18n/actions";

export default function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations("LanguageSwitcher");
  const { isPending, hasError, save } = usePreferenceSave();

  return (
    <div>
      <select
        value={locale}
        onChange={({ target: { value } }) => save(() => setLocale(value))}
        disabled={isPending}
        aria-label={t("label")}
        className="bg-neutral-100 dark:bg-neutral-800 text-sm font-medium border border-neutral-300 dark:border-neutral-700 rounded-md py-1.5 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
      >
        <option value="pt">🇧🇷 Portuguese</option>
        <option value="en">🇺🇸 English</option>
        <option value="es">🇪🇸 Spanish</option>
      </select>
      {hasError && (
        <p role="alert" className="text-sm text-danger">
          {t("error")}
        </p>
      )}
    </div>
  );
}
