"use client";

import * as Popover from "@radix-ui/react-popover";
import {
  IconBell,
  IconBookmark,
  IconBookmarkFilled,
  IconCheck,
  IconGlobe,
  IconInfo,
  IconLocate,
  IconMapPin,
  IconMenu,
  IconMoon,
  IconSun,
  IconTrash,
  IconWarning,
} from "@/components/icons/AtmosIcons";
import { useMemo, useState } from "react";
import { LocationSearch } from "@/components/layout/LocationSearch";
import { getMessages } from "@/config/i18n";
import { generateWeatherInsights } from "@/engines/insight-engine";
import { useAirQualityQuery, useWeatherQuery } from "@/hooks/useWeatherData";
import { useAtmosStore } from "@/stores/useAtmosStore";
import { cn } from "@/lib/utils";

export function Header({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const locale = useAtmosStore((s) => s.locale);
  const setLocale = useAtmosStore((s) => s.setLocale);
  const theme = useAtmosStore((s) => s.theme);
  const setTheme = useAtmosStore((s) => s.setTheme);
  const units = useAtmosStore((s) => s.units);
  const updateUnits = useAtmosStore((s) => s.updateUnits);
  const currentLocation = useAtmosStore((s) => s.currentLocation);
  const setCurrentLocation = useAtmosStore((s) => s.setCurrentLocation);
  const savedLocations = useAtmosStore((s) => s.savedLocations);
  const toggleSavedLocation = useAtmosStore((s) => s.toggleSavedLocation);
  const removeSavedLocation = useAtmosStore((s) => s.removeSavedLocation);
  const thresholds = useAtmosStore((s) => s.thresholds);
  const readInsightIds = useAtmosStore((s) => s.readInsightIds);
  const markAllInsightsRead = useAtmosStore((s) => s.markAllInsightsRead);

  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const t = getMessages(locale).header;

  const { data: weather } = useWeatherQuery(currentLocation, 3);
  const { data: aq } = useAirQualityQuery(currentLocation);

  const insights = useMemo(() => {
    if (!weather) return [];
    return generateWeatherInsights({
      weather,
      airQuality: aq?.current ?? null,
      thresholds,
      locale,
    });
  }, [weather, aq, thresholds, locale]);

  const unreadCount = insights.filter((i) => !readInsightIds.includes(i.id)).length;
  const isSaved = savedLocations.some((l) => l.id === currentLocation.id);

  const handleLocate = () => {
    if (!("geolocation" in navigator)) {
      setGeoMessage(
        locale === "vi"
          ? "Trình duyệt không hỗ trợ định vị."
          : "Geolocation is not supported."
      );
      return;
    }
    setGeoMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCurrentLocation({
          id: `geo-${pos.coords.latitude.toFixed(2)}-${pos.coords.longitude.toFixed(2)}`,
          name: locale === "vi" ? "Vị trí hiện tại" : "Current location",
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        });
      },
      () => {
        setGeoMessage(
          locale === "vi"
            ? "Bạn đã từ chối quyền định vị. Hãy tìm kiếm thành phố thủ công."
            : "Location permission denied. Search for a city manually."
        );
      },
      { timeout: 8000 }
    );
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <header className="sticky top-0 z-30 border-b border-white/12 bg-white/[0.04] backdrop-blur-2xl shadow-[inset_0_-1px_0_rgba(255,255,255,0.08)]">
      <div className="flex h-14 items-center justify-between gap-2 px-3 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink lg:hidden"
          >
            <IconMenu className="h-4 w-4" />
          </button>

          <LocationSearch
            compact
            onSelect={setCurrentLocation}
            className="w-full max-w-xs sm:max-w-sm"
          />

          <button
            type="button"
            onClick={handleLocate}
            title={t.useCurrentLocation}
            aria-label={t.useCurrentLocation}
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-ink-2 transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-accent sm:inline-flex"
          >
            <IconLocate className="h-4 w-4" />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Quick Save current location */}
          <button
            type="button"
            onClick={() => toggleSavedLocation(currentLocation)}
            title={isSaved ? t.removeSaved : t.saveCurrent}
            aria-label={isSaved ? t.removeSaved : t.saveCurrent}
            className={cn(
              "hidden h-9 w-9 items-center justify-center rounded-lg border transition-colors sm:inline-flex",
              isSaved
                ? "border-accent/40 bg-accent-soft text-accent"
                : "border-line text-ink-2 hover:border-line-strong hover:text-ink"
            )}
          >
            {isSaved ? (
              <IconBookmarkFilled className="h-4 w-4" />
            ) : (
              <IconBookmark className="h-4 w-4" />
            )}
          </button>

          {/* Saved locations popover */}
          <Popover.Root>
            <Popover.Trigger asChild>
              <button
                type="button"
                aria-label={t.savedLocations}
                className="hidden h-9 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-ink md:inline-flex"
              >
                <IconMapPin className="h-3.5 w-3.5 text-accent" />
                <span className="max-w-[120px] truncate">{currentLocation.name}</span>
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="end"
                sideOffset={8}
                className="z-50 w-72 rounded-xl border border-line-strong bg-elevated p-2 shadow-2xl"
              >
                <div className="px-2 py-1.5 text-xs font-semibold text-ink-2">
                  {t.savedLocations}
                </div>
                <div className="mt-1 space-y-1">
                  {savedLocations.length === 0 ? (
                    <p className="px-2 py-3 text-xs text-ink-muted">—</p>
                  ) : (
                    savedLocations.map((loc) => {
                      const active = loc.id === currentLocation.id;
                      return (
                        <div
                          key={loc.id}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors",
                            active ? "bg-accent-soft" : "hover:bg-surface-2"
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => setCurrentLocation(loc)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            {active ? (
                              <IconCheck className="h-3.5 w-3.5 shrink-0 text-accent" />
                            ) : (
                              <IconMapPin className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                            )}
                            <span className="truncate text-sm text-ink">
                              {loc.name}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeSavedLocation(loc.id)}
                            aria-label={`${t.removeSaved} ${loc.name}`}
                            className="rounded p-1 text-ink-muted hover:text-crit"
                          >
                            <IconTrash className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>

          {/* Notifications */}
          <Popover.Root>
            <Popover.Trigger asChild>
              <button
                type="button"
                aria-label={t.notifications}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink-2 transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-ink"
              >
                <IconBell className="h-4 w-4" />
                {unreadCount > 0 ? (
                  <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-warn" />
                ) : null}
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="end"
                sideOffset={8}
                className="z-50 w-80 max-w-[calc(100vw-24px)] rounded-xl border border-line-strong bg-elevated p-3 shadow-2xl"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">
                    {t.notifications}
                  </span>
                  {insights.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        markAllInsightsRead(insights.map((i) => i.id))
                      }
                      className="text-[11px] font-medium text-accent hover:underline"
                    >
                      {t.markAllRead}
                    </button>
                  ) : null}
                </div>
                {insights.length === 0 ? (
                  <p className="py-4 text-center text-xs text-ink-muted">
                    {t.noNotifications}
                  </p>
                ) : (
                  <div className="max-h-72 space-y-2 overflow-y-auto atmos-scroll">
                    {insights.slice(0, 6).map((item) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-line bg-surface-2/60 p-2.5"
                      >
                        <div className="flex items-start gap-2">
                          {item.severity === "warning" ? (
                            <IconWarning className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
                          ) : (
                            <IconInfo className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-ink">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-ink-2">
                              {item.description}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>

          {/* Unit quick switch */}
          <button
            type="button"
            onClick={() =>
              updateUnits({ temp: units.temp === "c" ? "f" : "c" })
            }
            aria-label="Toggle temperature unit"
            className="inline-flex h-9 items-center justify-center rounded-lg border border-line px-2.5 font-mono text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-ink"
          >
            °{units.temp.toUpperCase()}
          </button>

          {/* Locale switch */}
          <button
            type="button"
            onClick={() => setLocale(locale === "vi" ? "en" : "vi")}
            aria-label={t.switchLang}
            className="hidden h-9 items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-ink sm:inline-flex"
          >
            <IconGlobe className="h-3.5 w-3.5" />
            <span>{locale.toUpperCase()}</span>
          </button>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t.switchTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink-2 transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-ink"
          >
            {theme === "dark" ? (
              <IconSun className="h-4 w-4" />
            ) : (
              <IconMoon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {geoMessage ? (
        <div className="border-t border-line bg-warn/10 px-4 py-1.5 text-xs text-warn">
          {geoMessage}
        </div>
      ) : null}
    </header>
  );
}
