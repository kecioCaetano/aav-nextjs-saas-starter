"use client";

import { createContext, useContext } from "react";
import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Users, Settings, Shield, Activity, House, LogOut, List } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const NavigateContext = createContext<() => void>(() => {});
const NavigateProvider = NavigateContext.Provider;

function useNavigate() {
  return useContext(NavigateContext);
}

type NavLinkProps = {
  href: string;
  icon: ComponentType<{ className?: string }>;
  className?: string;
  children: ReactNode;
};

function NavLink({
  href,
  icon: Icon,
  className = "",
  children,
}: NavLinkProps) {
  const isActive = usePathname() === href;
  const onNavigate = useNavigate();
  const activeClassName = isActive ? "bg-gray-100 dark:bg-secondary" : "";
  return (
    <Button
      asChild
      variant={isActive ? "secondary" : "ghost"}
      className={`shadow-none w-full justify-start ${activeClassName} ${className}`}
    >
      <Link
        href={href}
        aria-current={isActive ? "page" : undefined}
        onClick={onNavigate}
      >
        <Icon className="h-4 w-4" />
        {children}
      </Link>
    </Button>
  );
}

const accordionTriggerClassName =
  "px-3 hover:no-underline hover:bg-gray-100 dark:hover:bg-secondary";

type SettingsMenuProps = {
  onSignOut: () => Promise<void>;
};

function SettingsMenu({
  onSignOut,
}: SettingsMenuProps) {
  const t = useTranslations("Menu");
  const header = useTranslations("Header");
  const navItems = [
    { href: "/dashboard/team", icon: Users, label: t("team") },
    { href: "/dashboard/general", icon: Settings, label: t("general") },
    { href: "/dashboard/activity", icon: Activity, label: t("activity") },
    { href: "/dashboard/security", icon: Shield, label: t("security") },
  ];

  return (
    <AccordionItem value="settings" className="border-b-0">
      <AccordionTrigger className={accordionTriggerClassName}>
        <span className="flex items-center gap-2">
          <Settings className="h-4 w-4" />
          {t("settings")}
        </span>
      </AccordionTrigger>
      <AccordionContent className="space-y-1 pl-3">
        {navItems.map((item) => (
          <NavLink
            key={item.href}
            href={item.href}
            icon={item.icon}
          >
            {item.label}
          </NavLink>
        ))}
        <form action={onSignOut}>
          <Button type="submit" variant="ghost" className="w-full justify-start shadow-none">
            <LogOut className="h-4 w-4" />
            {header("signOut")}
          </Button>
        </form>
      </AccordionContent>
    </AccordionItem>
  );
}

function AdminMenu() {
  const t = useTranslations("Menu");
  return (
    <AccordionItem value="admin" className="border-b-0">
      <AccordionTrigger className={accordionTriggerClassName}>
        <span className="flex items-center gap-2">
          <Shield className="h-4 w-4" />
          {t("admin")}
        </span>
      </AccordionTrigger>
      <AccordionContent className="space-y-1 pl-3">
        <NavLink href="/dashboard/admin/menus" icon={List}>
          {t("menus")}
        </NavLink>
      </AccordionContent>
    </AccordionItem>
  );
}

type SidebarProps = {
  isOpen: boolean;
  onNavigate: () => void;
  onSignOut: () => Promise<void>;
};

export function Sidebar({
  isOpen,
  onNavigate,
  onSignOut,
}: SidebarProps) {
  const t = useTranslations("Menu");
  const pathname = usePathname();
  const displayClassName = isOpen ? "block" : "hidden";
  const positionClassName = isOpen ? "translate-x-0" : "-translate-x-full";

  return (
    <aside
      className={`w-64 bg-white lg:bg-gray-50 dark:bg-background lg:dark:bg-background border-r border-hairline lg:block ${displayClassName} lg:relative absolute inset-y-0 left-0 z-40 transform transition-transform duration-300 ease-in-out lg:translate-x-0 ${positionClassName}`}
    >
      <nav aria-label={t("sidebarNavigation")} className="h-full overflow-y-auto p-4">
        <NavigateProvider value={onNavigate}>
          <NavLink href="/dashboard" icon={House} className="mb-2">
            {t("welcome")}
          </NavLink>
          <Accordion
            type="single"
            collapsible
            defaultValue={pathname.startsWith("/dashboard/admin") ? "admin" : "settings"}
          >
            <SettingsMenu onSignOut={onSignOut} />
            <AdminMenu />
          </Accordion>
        </NavigateProvider>
      </nav>
    </aside>
  );
}
