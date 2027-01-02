"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { mutate } from "swr";
import { Button } from "@/components/ui/button";
import { signOut } from "@/app/(login)/actions";
import { Sidebar } from "@/components/dashboard/Sidebar";

type MobileBarProps = { isOpen: boolean; onToggle: () => void };

function MobileBar({ isOpen, onToggle }: MobileBarProps) {
  const pathname = usePathname();
  const t = useTranslations("Menu");
  return (
    <div className="flex items-center justify-between border-b border-hairline bg-card px-4 py-2 lg:hidden">
      <span className="title-section">
        {pathname === "/dashboard" ? t("welcome") : t("settings")}
      </span>
      <Button
        className="-mr-2"
        variant="ghost"
        size="icon"
        aria-expanded={isOpen}
        onClick={onToggle}
      >
        <Menu className="size-6" />
        <span className="sr-only">{t("toggleSidebar")}</span>
      </Button>
    </div>
  );
}

type DashboardShellProps = {
  children: React.ReactNode;
};

export function DashboardShell({
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  async function handleSignOut() {
    await signOut();
    mutate("/api/user");
    // null, not a cleared key, so the previous account's server fallback is not shown again.
    mutate("/api/team", null, { revalidate: false });
    router.push("/");
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") setIsSidebarOpen(false);
  }

  return (
    <div className="flex flex-1 flex-col max-w-7xl mx-auto w-full lg:pl-8" onKeyDown={handleKeyDown}>
      <MobileBar isOpen={isSidebarOpen} onToggle={() => setIsSidebarOpen((isOpen) => !isOpen)} />

      <div className="relative flex flex-1 overflow-hidden">
        <Sidebar
          isOpen={isSidebarOpen}
          onNavigate={() => setIsSidebarOpen(false)}
          onSignOut={handleSignOut}
        />

        {!!isSidebarOpen && (
          <div
            aria-hidden="true"
            className="absolute inset-0 z-30 bg-plate/60 animate-in fade-in-0 duration-panel lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-0 lg:py-4">{children}</main>
      </div>
    </div>
  );
}
