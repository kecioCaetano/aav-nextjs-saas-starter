"use client";

import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import type { PublicUser } from "@/lib/db/schema";
import useSWR from "swr";
import { apiFetcher } from "@/lib/api/fetcher";
import { ModeToggle } from "@/components/preferences/modeToggle";
import Image from "next/image";
import LanguageSwitcher from "@/components/preferences/languageSwitcher";
import FontScaleSwitcher from "@/components/preferences/fontScaleSwitcher";
import { useTranslations } from "next-intl";

function UserLink() {
  const t = useTranslations("Header");
  const { data: user } = useSWR<PublicUser | null>("/api/user", apiFetcher);

  if (user) return null;

  return (
    <Button asChild className="rounded-sm">
      <Link href="/sign-up">{t("signUp")}</Link>
    </Button>
  );
}

function Header() {
  const t = useTranslations("Header");
  return (
    <header className="border-b border-hairline">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap justify-between items-center gap-4">
        <Link href="/" className="flex items-center">
          <Image
            src="/images/proller-logo.svg"
            alt="Proller"
            width={165}
            height={35}
            className="dark:hidden"
          />
          <Image
            src="/images/proller-logo-dark.svg"
            alt="Proller"
            width={165}
            height={35}
            className="hidden dark:block"
          />
        </Link>
        <nav aria-label={t("mainNavigation")} className="flex flex-wrap items-center gap-3">
          <FontScaleSwitcher />
          <LanguageSwitcher />
          <ModeToggle />
          <Suspense fallback={<div className="h-9" />}>
            <UserLink />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

type LayoutProps = { children: React.ReactNode };

export default function Layout({ children }: LayoutProps) {
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      {children}
    </div>
  );
}
