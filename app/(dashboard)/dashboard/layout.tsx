"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { mutate } from "swr";
import { signOut } from "@/app/(login)/actions";
import { Sidebar } from "@/components/dashboard/sidebar";

type DashboardLayoutProps = {
  children: React.ReactNode;
};

export default function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const t = useTranslations("Menu");

  async function handleSignOut() {
    await signOut();
    mutate("/api/user");
    // null, not a cleared key, so the previous account's server fallback is not shown again.
    mutate("/api/team", null, { revalidate: false });
    router.push("/");
  }

  return (
    <div className="flex flex-col min-h-[calc(100dvh-68px)] max-w-7xl mx-auto w-full">
      {/* Mobile header */}
      <div className="lg:hidden flex items-center justify-between bg-white dark:bg-background border-b border-hairline p-4">
        <div className="flex items-center">
          <span className="font-medium">
            {pathname === "/dashboard"
              ? t("welcome")
              : t("settings")}
          </span>
        </div>
        <Button
          className="-mr-3"
          variant="ghost"
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        >
          <Menu className="h-6 w-6" />
          <span className="sr-only">{t("toggleSidebar")}</span>
        </Button>
      </div>

      <div className="flex flex-1 overflow-hidden h-full">
        <Sidebar
          isOpen={isSidebarOpen}
          onNavigate={() => setIsSidebarOpen(false)}
          onSignOut={handleSignOut}
        />

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-0 lg:p-4">{children}</main>
      </div>
    </div>
  );
}
