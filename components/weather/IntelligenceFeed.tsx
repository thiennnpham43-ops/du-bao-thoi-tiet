"use client";

import {
  IconAstronomy,
  IconCheck,
  IconEyeOff,
  IconInfo,
  IconWarning,
} from "@/components/icons/AtmosIcons";
import { useMemo, useState } from "react";
import { getMessages } from "@/config/i18n";
import { generateWeatherInsights } from "@/engines/insight-engine";
import { calculateOutdoorScore } from "@/engines/scoring-engine";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type {
  AirQualityCurrent,
  WeatherInsight,
  WeatherSnapshot,
} from "@/types/weather";
import { cn } from "@/lib/utils";

type FilterTab = "all" | "warning" | "weather" | "environment" | "outdoor";

export function IntelligenceFeed({
  weather,
  airQuality,
}: {
  weather: WeatherSnapshot;
  airQuality: AirQualityCurrent | null;
}) {
  const locale = useAtmosStore((s) => s.locale);
  const thresholds = useAtmosStore((s) => s.thresholds);
  const dismissedIds = useAtmosStore((s) => s.dismissedInsightIds);
  const readIds = useAtmosStore((s) => s.readInsightIds);
  const dismissInsight = useAtmosStore((s) => s.dismissInsight);
  const markInsightRead = useAtmosStore((s) => s.markInsightRead);

  const [tab, setTab] = useState<FilterTab>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showScoreBreakdown, setShowScoreBreakdown] = useState(false);

  const msg = getMessages(locale);
  const t = msg.home;

  const outdoor = useMemo(
    () => calculateOutdoorScore({ weather, airQuality, locale }),
    [weather, airQuality, locale]
  );

  const allInsights = useMemo(
    () =>
      generateWeatherInsights({
        weather,
        airQuality,
        thresholds,
        locale,
      }).filter((i) => !dismissedIds.includes(i.id)),
    [weather, airQuality, thresholds, locale, dismissedIds]
  );

  const filtered = allInsights.filter((item) => {
    if (tab === "all") return true;
    if (tab === "warning") return item.severity === "warning" || item.severity === "notice";
    return item.category === tab;
  });

  const scoreColor =
    outdoor.status === "good"
      ? "var(--atmos-ok)"
      : outdoor.status === "fair"
      ? "var(--atmos-accent)"
      : outdoor.status === "caution"
      ? "var(--atmos-warning)"
      : outdoor.status === "poor"
      ? "var(--atmos-critical)"
      : "var(--atmos-text-muted)";

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const pct = outdoor.score !== null ? outdoor.score / 100 : 0;

  const tabs: Array<{ id: FilterTab; label: string }> = [
    { id: "all", label: t.tabAll },
    { id: "warning", label: t.tabWarning },
    { id: "weather", label: t.tabWeather },
    { id: "environment", label: t.tabEnv },
    { id: "outdoor", label: t.tabOutdoor },
  ];

  const componentLabel = (k: "rain" | "thermal" | "wind" | "uv" | "air") => {
    const map =
      locale === "vi"
        ? { rain: "Mưa", thermal: "Nhiệt", wind: "Gió", uv: "UV", air: "AQI" }
        : { rain: "Rain", thermal: "Thermal", wind: "Wind", uv: "UV", air: "AQI" };
    return map[k];
  };

  return (
    <section className="atmos-panel flex flex-col p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <IconAstronomy className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">{t.intelTitle}</h2>
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">{t.intelSubtitle}</p>
        </div>
      </div>

      {/* Outdoor suitability score summary */}
      <div className="mt-4 rounded-xl border border-line bg-surface-2/55 p-3.5">
        <div className="flex items-center gap-4">
          <div className="relative h-20 w-20 shrink-0">
            <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle
                cx="42"
                cy="42"
                r={radius}
                fill="none"
                stroke="var(--atmos-border-strong)"
                strokeWidth="7"
              />
              <circle
                cx="42"
                cy="42"
                r={radius}
                fill="none"
                stroke={scoreColor}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - pct)}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-semibold text-ink tabular-nums">
                {outdoor.score ?? "—"}
              </span>
              <span className="text-[10px] text-ink-muted">/100</span>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">{t.outdoorTitle}</p>
            <p className="mt-0.5 text-xs text-ink-2">
              {msg.status[outdoor.status]} · {t.completeness}{" "}
              <span className="font-mono tabular-nums">
                {outdoor.dataCompleteness}%
              </span>
            </p>
            <button
              type="button"
              onClick={() => setShowScoreBreakdown((v) => !v)}
              className="mt-1.5 text-[11px] font-medium text-accent hover:underline"
            >
              {showScoreBreakdown
                ? locale === "vi"
                  ? "Ẩn cách tính"
                  : "Hide breakdown"
                : locale === "vi"
                ? "Xem cách tính"
                : "Show breakdown"}
            </button>
          </div>
        </div>

        {showScoreBreakdown ? (
          <div className="mt-3 space-y-2 border-t border-line pt-3">
            {outdoor.components.map((c) => (
              <div key={c.key} className="flex items-center justify-between gap-2 text-xs">
                <span className="text-ink-2">
                  {componentLabel(c.key)}{" "}
                  <span className="font-mono text-[10px] text-ink-muted">
                    ({c.adjustedWeight !== null ? `${Math.round(c.adjustedWeight * 100)}%` : "—"})
                  </span>
                </span>
                <span className="font-mono text-[11px] text-ink tabular-nums">
                  {c.rawValue ?? (locale === "vi" ? "thiếu" : "missing")}
                </span>
              </div>
            ))}
            <p className="pt-1 text-[11px] leading-relaxed text-ink-muted">
              {outdoor.disclaimer}
            </p>
          </div>
        ) : null}
      </div>

      {/* Category tabs */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              "rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors",
              tab === item.id
                ? "bg-accent-soft text-accent"
                : "text-ink-muted hover:bg-surface-2 hover:text-ink"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Insight rows */}
      <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-0.5 atmos-scroll max-h-[340px]">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-ink-muted">{t.noInsights}</p>
        ) : (
          filtered.map((item: WeatherInsight) => {
            const isRead = readIds.includes(item.id);
            const isExpanded = expandedId === item.id;
            return (
              <div
                key={item.id}
                className={cn(
                  "rounded-xl border border-line bg-surface-2/40 p-3 transition-colors",
                  isRead && "opacity-75"
                )}
              >
                <div className="flex items-start gap-2.5">
                  {item.severity === "warning" ? (
                    <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                  ) : item.severity === "notice" ? (
                    <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-temp" />
                  ) : (
                    <IconInfo className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-ink">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-2">
                      {item.description}
                    </p>
                    {isExpanded ? (
                      <div className="mt-2 rounded-lg border border-line bg-surface p-2 text-[11px] text-ink-muted">
                        <p>{item.ruleExplanation}</p>
                        <p className="mt-1 font-mono text-[10px]">
                          {t.viewSources}: {item.sourceVariables.join(", ")}
                        </p>
                      </div>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-ink-muted">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : item.id)
                        }
                        className="font-medium text-accent hover:underline"
                      >
                        {t.viewSources}
                      </button>
                      {!isRead ? (
                        <button
                          type="button"
                          onClick={() => markInsightRead(item.id)}
                          className="inline-flex items-center gap-1 hover:text-ink"
                        >
                          <IconCheck className="h-3 w-3" />
                          {t.markRead}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => dismissInsight(item.id)}
                        className="inline-flex items-center gap-1 hover:text-ink"
                      >
                        <IconEyeOff className="h-3 w-3" />
                        {t.dismiss}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
