import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function SignUpLink() {
  const t = useTranslations("Header");
  return (
    <Button asChild className="rounded-sm">
      <Link href="/sign-up">{t("signUp")}</Link>
    </Button>
  );
}
