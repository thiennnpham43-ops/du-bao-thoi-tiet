"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  IconAir,
  IconAstronomy,
  IconCompare,
  IconCompass,
  IconForecast,
  IconGlobe,
  IconHistory,
  IconMenu,
  IconOverview,
  IconRadar,
  IconSettings,
  IconSidebarClose,
  IconSidebarOpen,
  IconClose,
  type AtmosIconProps,
} from "@/components/icons/AtmosIcons";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Header } from "@/components/layout/Header";
import { AtmosLogo } from "@/components/ui/AtmosLogo";
import { LiquidGlassInteractions } from "@/components/ui/LiquidGlassInteractions";
import { GlobalRainSplashOverlay } from "@/components/weather/GlobalRainSplashOverlay";
import { getMessages } from "@/config/i18n";
import { useAtmosStore } from "@/stores/useAtmosStore";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  key: keyof ReturnType<typeof getMessages>["nav"];
  icon: React.ComponentType<AtmosIconProps>;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/", key: "home", icon: IconOverview },
  { href: "/forecast", key: "forecast", icon: IconForecast },
  { href: "/air-quality", key: "airQuality", icon: IconAir },
  { href: "/radar", key: "radar", icon: IconRadar },
  { href: "/earth", key: "earth", icon: IconGlobe },
  { href: "/astronomy", key: "astronomy", icon: IconAstronomy },
  { href: "/comparison", key: "comparison", icon: IconCompare },
  { href: "/history", key: "history", icon: IconHistory },
  { href: "/settings", key: "settings", icon: IconSettings },
];

const MOBILE_TABS: Array<{
  href: string;
  key: keyof ReturnType<typeof getMessages>["nav"];
  shortLabel: { vi: string; en: string };
  icon: React.ComponentType<AtmosIconProps>;
}> = [
  { href: "/", key: "home", shortLabel: { vi: "Tổng quan", en: "Home" }, icon: IconOverview },
  { href: "/forecast", key: "forecast", shortLabel: { vi: "Dự báo", en: "Forecast" }, icon: IconForecast },
  { href: "/radar", key: "radar", shortLabel: { vi: "Radar", en: "Radar" }, icon: IconRadar },
  { href: "/earth", key: "earth", shortLabel: { vi: "Trái Đất", en: "Earth" }, icon: IconGlobe },
  { href: "__menu__", key: "more", shortLabel: { vi: "Thêm", en: "More" }, icon: IconCompass },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const locale = useAtmosStore((s) => s.locale);
  const collapsed = useAtmosStore((s) => s.sidebarCollapsed);
  const setCollapsed = useAtmosStore((s) => s.setSidebarCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const nav = getMessages(locale).nav;

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="flex min-h-svh w-full">
      {/* Desktop collapsible sidebar (liquid glass) */}
      <aside
        className={cn(
          "sticky top-0 hidden h-svh shrink-0 flex-col border-r border-white/12 bg-white/[0.04] backdrop-blur-2xl shadow-[inset_-1px_0_0_rgba(255,255,255,0.06)] transition-[width] duration-300 lg:flex",
          collapsed ? "w-[70px]" : "w-[228px]"
        )}
      >
        <div
          className={cn(
            "flex h-14 items-center border-b border-line px-4",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          <Link
            href="/"
            className="flex items-center gap-2.5 text-ink focus-visible:outline-accent"
          >
            <AtmosLogo className="text-accent" size={24} />
            {!collapsed ? (
              <span className="text-sm font-semibold tracking-[0.14em]">
                ATMOS
              </span>
            ) : null}
          </Link>
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3 atmos-scroll"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? nav[item.key] : undefined}
                className={cn(
                  "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  collapsed && "justify-center px-0",
                  active
                    ? "text-white"
                    : "text-ink-2 hover:bg-white/[0.06] hover:text-ink"
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="atmos-sidebar-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-xl border border-sky-300/35 bg-gradient-to-br from-sky-400/28 to-blue-500/14 shadow-[inset_0_1px_0_rgba(255,255,255,0.34),0_6px_18px_rgba(56,189,248,0.18)]"
                    aria-hidden="true"
                  />
                ) : null}
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                {!collapsed ? (
                  <span className="truncate">{nav[item.key]}</span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-line p-2.5">
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? nav.expand : nav.collapse}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink",
              collapsed && "justify-center px-0"
            )}
          >
            {collapsed ? (
              <IconSidebarOpen className="h-4 w-4" />
            ) : (
              <>
                <IconSidebarClose className="h-4 w-4" />
                <span>{nav.collapse}</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setDrawerOpen(true)} />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-3.5 pb-24 pt-4 sm:px-6 sm:pt-5 lg:pb-10">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 14, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Physical rain collision & splash over UI buttons/cards when raining or previewed */}
      <GlobalRainSplashOverlay />
      <LiquidGlassInteractions />

      {/* Mobile bottom navigation (liquid glass) */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-line bg-bg/75 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] lg:hidden"
      >
        <div className="grid grid-cols-5 px-1 pb-[env(safe-area-inset-bottom)]">
          {MOBILE_TABS.map((item) => {
            const Icon = item.icon;
            if (item.href === "__menu__") {
              return (
                <button
                  key="more"
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-ink-muted hover:text-ink"
                >
                  <IconMenu className="h-5 w-5" strokeWidth={1.75} />
                  <span className="truncate">{item.shortLabel[locale]}</span>
                </button>
              );
            }
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                  active ? "text-accent" : "text-ink-muted hover:text-ink"
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={1.75} />
                <span className="truncate">{item.shortLabel[locale]}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Mobile slide-over navigation drawer */}
      <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/55 backdrop-blur-xs lg:hidden" />
          <Dialog.Content className="fixed bottom-0 left-0 top-0 z-50 flex w-72 max-w-[82vw] flex-col border-r border-line-strong bg-surface p-4 shadow-2xl lg:hidden">
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2.5">
                <AtmosLogo className="text-accent" size={24} />
                <Dialog.Title className="text-sm font-semibold tracking-[0.14em] text-ink">
                  ATMOS
                </Dialog.Title>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close navigation"
                  className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-2 hover:text-ink"
                >
                  <IconClose className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto atmos-scroll">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-accent-soft text-accent"
                        : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                    )}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                    <span>{nav[item.key]}</span>
                  </Link>
                );
              })}
            </nav>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
