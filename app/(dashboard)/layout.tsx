import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { ModeToggle } from "@/components/preferences/ModeToggle";
import { LanguageSwitcher } from "@/components/preferences/LanguageSwitcher";
import { FontScaleSwitcher } from "@/components/preferences/FontScaleSwitcher";
import { SignUpLink } from "./SignUpLink";
import { UserLink } from "./UserLink";

async function Header() {
  const t = await getTranslations("Header");
  // Visitors see the button at once, and signed-in people never see it flash.
  const hasSession = (await cookies()).has("session");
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
          <Suspense fallback={hasSession ? null : <SignUpLink />}>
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
