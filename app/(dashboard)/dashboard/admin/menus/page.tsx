import { useTranslations } from "next-intl";

export default function AdminMenusPage() {
  const t = useTranslations("Menu");

  return (
    <section className="flex-1 p-4 lg:p-8">
      <h1 className="title-page mb-6 lg:mb-8">
        {t("menus")}
      </h1>
      <p className="max-w-prose border-t border-hairline pt-5 text-body-copy">
        {t("menusUnavailable")}
      </p>
    </section>
  );
}
