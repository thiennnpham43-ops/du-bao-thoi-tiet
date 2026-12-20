"use client";

import {
  IconAir,
  IconChevronDown,
  IconChevronUp,
  IconDroplets,
  IconSunrise,
  IconSunset,
} from "@/components/icons/AtmosIcons";
import { useMemo, useState } from "react";
import { WeatherIcon } from "@/components/ui/WeatherIcon";
import { getMessages } from "@/config/i18n";
import { getWmoDescriptor } from "@/config/wmo";
import { buildMultiDayReport, type RainLevel } from "@/engines/rain-verdict";
import { convertPrecip, formatPrecipUnit } from "@/lib/calculations/units";
import { formatTemp, formatWind } from "@/lib/formatters/weather";
import {
  extractClockHHMM,
  formatLocalDateShort,
  formatWeekdayShort,
} from "@/lib/time/timezone";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type { WeatherSnapshot } from "@/types/weather";
import { cn } from "@/lib/utils";

function badgeClasses(level: RainLevel): string {
  switch (level) {
    case "none":
      return "text-ok bg-ok/12 border-ok/25";
    case "unlikely":
      return "text-ink-2 bg-surface-2 border-line";
    case "possible":
      return "text-temp bg-temp/12 border-temp/30";
    case "likely":
      return "text-rain bg-rain/12 border-rain/30";
    case "high":
      return "text-crit bg-crit/12 border-crit/30";
    default:
      return "text-ink-muted bg-surface-2 border-line";
  }
}

export function DailyForecastList({ weather }: { weather: WeatherSnapshot }) {
  const locale = useAtmosStore((s) => s.locale);
  const units = useAtmosStore((s) => s.units);
  const t = getMessages(locale).home;
  const [expanded, setExpanded] = useState(false);
  const [openDate, setOpenDate] = useState<string | null>(
    weather.daily[0]?.date ?? null
  );

  const reports = useMemo(
    () => buildMultiDayReport(weather, locale),
    [weather, locale]
  );

  const shown = expanded ? reports : reports.slice(0, 10);
  const pUnit = formatPrecipUnit(units.precip);

  const allMins = shown
    .map((r) => r.daily.tempMin)
    .filter((v): v is number => v !== null);
  const allMaxs = shown
    .map((r) => r.daily.tempMax)
    .filter((v): v is number => v !== null);
  const globalMin = allMins.length > 0 ? Math.min(...allMins) : 0;
  const globalMax = allMaxs.length > 0 ? Math.max(...allMaxs) : 30;
  const span = Math.max(1, globalMax - globalMin);

  return (
    <section className="atmos-panel p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">
            {locale === "vi"
              ? `Dự báo chi tiết ${shown.length} ngày`
              : `${shown.length}-day detailed forecast`}
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            {locale === "vi"
              ? "Nhấn vào bất kỳ ngày nào để xem phân tích mưa, sáng/trưa/tối/đêm và nhận xét."
              : "Click any row for hourly rain windows, day-part breakdown, and commentary."}
          </p>
        </div>
        <span className="font-mono text-[11px] text-ink-muted tabular-nums">
          {weather.location.name}
        </span>
      </div>

      <div className="divide-y divide-line">
        {shown.map((report, idx) => {
          const { daily, rainVerdict } = report;
          const wmo = getWmoDescriptor(daily.weatherCode);
          const isOpen = openDate === report.date;
          const leftPct =
            daily.tempMin !== null ? ((daily.tempMin - globalMin) / span) * 100 : 0;
          const widthPct =
            daily.tempMin !== null && daily.tempMax !== null
              ? Math.max(4, ((daily.tempMax - daily.tempMin) / span) * 100)
              : 0;

          return (
            <div key={report.date} className="py-1">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenDate(isOpen ? null : report.date)}
                className="grid w-full grid-cols-[minmax(70px,1fr)_28px_minmax(74px,auto)_minmax(58px,auto)_20px] items-center gap-2 rounded-xl px-1.5 py-2.5 text-left text-sm transition-colors hover:bg-surface-2/60 sm:grid-cols-[minmax(96px,1.05fr)_34px_minmax(108px,1.1fr)_minmax(96px,0.9fr)_40px_minmax(86px,1.5fr)_40px_22px] sm:gap-3 sm:px-2"
              >
                <div>
                  <p className="font-medium text-ink">
                    {formatWeekdayShort(daily.date, locale, idx === 0)}
                  </p>
                  <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                    {formatLocalDateShort(daily.date, locale)}
                  </p>
                </div>

                <WeatherIcon code={daily.weatherCode} isDay className="h-5 w-5" />

                <span
                  className={cn(
                    "inline-flex w-fit items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold",
                    badgeClasses(rainVerdict.level)
                  )}
                >
                  <span className="truncate">{rainVerdict.badge}</span>
                </span>

                <span className="hidden items-center gap-1 font-mono text-[11px] text-rain sm:inline-flex tabular-nums">
                  <IconDroplets className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {rainVerdict.peakProbability ?? 0}% ·{" "}
                  {rainVerdict.totalPrecipMm !== null
                    ? convertPrecip(rainVerdict.totalPrecipMm, units.precip)?.toFixed(
                        units.precip === "in" ? 2 : 1
                      )
                    : "—"}
                  {pUnit}
                </span>

                <span className="hidden text-right text-xs font-medium text-ink-muted sm:inline tabular-nums">
                  {formatTemp(daily.tempMin, units.temp, { showUnit: false })}
                </span>

                <div
                  className="relative hidden h-1.5 w-full rounded-full bg-surface-2 sm:block"
                  aria-hidden="true"
                >
                  <div
                    className="absolute top-0 h-full rounded-full"
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      background:
                        "linear-gradient(90deg, var(--atmos-rain) 0%, var(--atmos-accent) 45%, var(--atmos-temp) 100%)",
                    }}
                  />
                </div>

                <span className="text-right text-xs font-semibold text-ink tabular-nums sm:text-left">
                  <span className="font-normal text-ink-muted sm:hidden">
                    {formatTemp(daily.tempMin, units.temp, { showUnit: false })}–
                  </span>
                  {formatTemp(daily.tempMax, units.temp, { showUnit: false })}
                </span>

                <IconChevronDown
                  className={cn(
                    "h-4 w-4 text-ink-muted transition-transform",
                    isOpen && "rotate-180 text-accent"
                  )}
                />
              </button>

              {isOpen ? (
                <div className="mb-3 mt-1 rounded-xl border border-line bg-surface-2/45 p-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="max-w-xl">
                      <p className="font-semibold text-ink">
                        {wmo.label[locale]} · {rainVerdict.headline}
                      </p>
                      <p className="mt-1 leading-relaxed text-ink-2">
                        {report.commentary}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-ink-muted tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <IconSunrise className="h-3.5 w-3.5 text-temp" />
                        {extractClockHHMM(daily.sunrise)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <IconSunset className="h-3.5 w-3.5 text-warn" />
                        {extractClockHHMM(daily.sunset)}
                      </span>
                    </div>
                  </div>

                  {/* Key daily telemetry */}
                  <div className="mt-3 grid grid-cols-2 gap-2.5 border-y border-line py-3 sm:grid-cols-4 tabular-nums">
                    <div>
                      <span className="text-ink-muted">
                        {locale === "vi" ? "Cảm nhận (thấp/cao)" : "Feels (min/max)"}
                      </span>
                      <p className="mt-0.5 font-medium text-ink">
                        {formatTemp(daily.feelsLikeMin, units.temp)} /{" "}
                        {formatTemp(daily.feelsLikeMax, units.temp)}
                      </p>
                    </div>
                    <div>
                      <span className="text-ink-muted">
                        {locale === "vi" ? "Mưa (đỉnh / tổng)" : "Rain (peak / sum)"}
                      </span>
                      <p className="mt-0.5 font-medium text-rain">
                        {rainVerdict.peakProbability ?? 0}% ·{" "}
                        {rainVerdict.totalPrecipMm !== null
                          ? `${convertPrecip(rainVerdict.totalPrecipMm, units.precip)?.toFixed(units.precip === "in" ? 2 : 1)} ${pUnit}`
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <span className="text-ink-muted">
                        {locale === "vi" ? "Gió max / giật" : "Wind / gusts"}
                      </span>
                      <p className="mt-0.5 font-medium text-ink">
                        {formatWind(daily.windSpeedMax, units.wind, 0)} /{" "}
                        {formatWind(daily.windGustsMax, units.wind, 0)}
                      </p>
                    </div>
                    <div>
                      <span className="text-ink-muted">
                        {locale === "vi" ? "UV max / Biên độ" : "UV max / Swing"}
                      </span>
                      <p className="mt-0.5 font-medium text-ink">
                        {daily.uvIndexMax !== null ? daily.uvIndexMax.toFixed(1) : "—"} /{" "}
                        {report.diurnalSwingC !== null
                          ? `${(units.temp === "f" ? report.diurnalSwingC * 1.8 : report.diurnalSwingC).toFixed(1)}°${units.temp.toUpperCase()}`
                          : "—"}
                      </p>
                    </div>
                  </div>

                  {/* Hourly session breakdown when available */}
                  {report.rainVerdict.dayParts.length > 0 ? (
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {report.rainVerdict.dayParts.map((part) => (
                        <div
                          key={part.key}
                          className="rounded-lg border border-line bg-surface p-2.5"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-medium text-ink">{part.label}</span>
                            <WeatherIcon
                              code={part.dominantCode}
                              isDay={part.key === "morning" || part.key === "afternoon"}
                              className="h-4 w-4"
                            />
                          </div>
                          <p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">
                            {formatTemp(part.tempAvg, units.temp)}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-rain tabular-nums">
                            <IconDroplets className="h-3 w-3" />
                            {part.rainProbPeak ?? 0}% ·{" "}
                            {part.precipSumMm !== null
                              ? `${convertPrecip(part.precipSumMm, units.precip)?.toFixed(units.precip === "in" ? 2 : 1)}${pUnit}`
                              : "—"}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-[10px] text-ink-muted tabular-nums">
                            <IconAir className="h-2.5 w-2.5" />
                            {formatWind(part.windMax, units.wind, 0)} · {part.humidityAvg ?? "—"}%
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {rainVerdict.windows.length > 0 ? (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-ink-muted">
                        {locale === "vi" ? "Khung mưa:" : "Rain windows:"}
                      </span>
                      {rainVerdict.windows.map((w) => (
                        <span
                          key={w.label}
                          className="rounded border border-rain/30 bg-rain/10 px-2 py-0.5 font-mono text-ink tabular-nums"
                        >
                          {w.label} ({w.peakProbability}%,{" "}
                          {convertPrecip(w.totalMm, units.precip)?.toFixed(
                            units.precip === "in" ? 2 : 1
                          )}
                          {pUnit})
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {reports.length > 10 ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-2/50 py-2 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
        >
          {expanded ? (
            <>
              <IconChevronUp className="h-3.5 w-3.5" />
              <span>{locale === "vi" ? "Thu gọn 10 ngày" : "Show 10 days"}</span>
            </>
          ) : (
            <>
              <IconChevronDown className="h-3.5 w-3.5" />
              <span>{t.expand16}</span>
            </>
          )}
        </button>
      ) : null}
    </section>
  );
}
