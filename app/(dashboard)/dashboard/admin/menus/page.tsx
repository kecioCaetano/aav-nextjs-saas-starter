import { useTranslations } from "next-intl";

export default function AdminMenusPage() {
  const t = useTranslations("Menu");

  return (
    <section className="flex-1 p-4 lg:p-8">
      <h1 className="mb-6 text-lg font-medium text-gray-900 dark:text-foreground lg:text-2xl">
        {t("menus")}
      </h1>
    </section>
  );
}
