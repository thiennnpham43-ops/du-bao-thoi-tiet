"use client";

import {
  IconBike,
  IconShirt,
  IconSprout,
  IconSun,
} from "@/components/icons/AtmosIcons";
import { useMemo } from "react";
import { buildDailyLivingAdvice } from "@/engines/living-advice";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type { AirQualityCurrent, WeatherSnapshot } from "@/types/weather";
import { cn } from "@/lib/utils";

const ICONS = {
  laundry: IconSun,
  commute: IconBike,
  clothing: IconShirt,
  garden: IconSprout,
} as const;

export function DailyLivingStrip({
  weather,
  airQuality,
}: {
  weather: WeatherSnapshot;
  airQuality: AirQualityCurrent | null;
}) {
  const locale = useAtmosStore((s) => s.locale);

  const items = useMemo(
    () => buildDailyLivingAdvice({ weather, airQuality, locale }),
    [weather, airQuality, locale]
  );

  return (
    <section
      aria-label={locale === "vi" ? "Gợi ý sinh hoạt hôm nay" : "Daily living tips"}
      className="atmos-panel p-5"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-ink">
          {locale === "vi"
            ? `Gợi ý sinh hoạt — ${weather.location.name}`
            : `Daily guidance — ${weather.location.name}`}
        </h2>
        <span className="text-[11px] text-ink-muted">
          {locale === "vi"
            ? "Tổng hợp trực tiếp từ số liệu giờ thực tế (không phải khuyến nghị y tế)"
            : "Derived from live hourly weather inputs (not medical advice)"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((item) => {
          const Icon = ICONS[item.id];
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-line bg-surface-2/45 p-3.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-2">
                    <Icon className="h-3.5 w-3.5 text-accent" />
                    {item.title}
                  </span>
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[10px] font-semibold",
                      item.status === "good" && "bg-ok/15 text-ok",
                      item.status === "caution" && "bg-temp/15 text-temp",
                      item.status === "avoid" && "bg-crit/15 text-crit"
                    )}
                  >
                    {item.status === "good"
                      ? locale === "vi"
                        ? "Thuận"
                        : "Good"
                      : item.status === "caution"
                      ? locale === "vi"
                        ? "Lưu ý"
                        : "Watch"
                      : locale === "vi"
                      ? "Hạn chế"
                      : "Avoid"}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-ink">
                  {item.verdict}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-2">
                  {item.detail}
                </p>
              </div>
              <p className="mt-2.5 font-mono text-[10px] text-ink-muted">
                {item.metricsUsed}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
