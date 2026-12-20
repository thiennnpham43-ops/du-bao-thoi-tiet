"use client";

import {
  IconAir,
  IconDroplets,
  IconRadar,
  IconRain,
  IconSun,
  IconThermometerCold,
} from "@/components/icons/AtmosIcons";
import Link from "next/link";
import { useMemo, useState } from "react";
import { WeatherIcon } from "@/components/ui/WeatherIcon";
import {
  buildMultiDayOutlook,
  buildMultiDayReport,
  type RainLevel,
} from "@/engines/rain-verdict";
import {
  convertPrecip,
  formatPrecipUnit,
} from "@/lib/calculations/units";
import { formatTemp, formatWind } from "@/lib/formatters/weather";
import { formatLocalDateShort, formatWeekdayShort } from "@/lib/time/timezone";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type { WeatherSnapshot } from "@/types/weather";
import { cn } from "@/lib/utils";

function levelTone(level: RainLevel) {
  switch (level) {
    case "none":
      return {
        badge: "bg-ok/15 text-ok border-ok/30",
        bar: "var(--atmos-ok)",
        border: "border-ok/25",
      };
    case "unlikely":
      return {
        badge: "bg-accent-soft text-accent border-accent/30",
        bar: "var(--atmos-accent)",
        border: "border-accent/25",
      };
    case "possible":
      return {
        badge: "bg-temp/15 text-temp border-temp/35",
        bar: "var(--atmos-temp)",
        border: "border-temp/30",
      };
    case "likely":
      return {
        badge: "bg-rain/15 text-rain border-rain/35",
        bar: "var(--atmos-rain)",
        border: "border-rain/30",
      };
    case "high":
      return {
        badge: "bg-crit/15 text-crit border-crit/35",
        bar: "var(--atmos-critical)",
        border: "border-crit/30",
      };
    default:
      return {
        badge: "bg-surface-2 text-ink-muted border-line",
        bar: "var(--atmos-text-muted)",
        border: "border-line",
      };
  }
}

export function RainDetailPanel({ weather }: { weather: WeatherSnapshot }) {
  const locale = useAtmosStore((s) => s.locale);
  const units = useAtmosStore((s) => s.units);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);

  const reports = useMemo(
    () => buildMultiDayReport(weather, locale),
    [weather, locale]
  );
  const outlook = useMemo(
    () => buildMultiDayOutlook(reports, locale),
    [reports, locale]
  );

  const safeIdx = Math.min(selectedDayIdx, Math.max(0, reports.length - 1));
  const activeDay = reports[safeIdx];
  if (!activeDay) return null;

  const tone = levelTone(activeDay.rainVerdict.level);
  const pUnit = formatPrecipUnit(units.precip);
  const quickDays = reports.slice(0, 3);
  const maxDailyMm = Math.max(
    4,
    ...reports.map((r) => r.rainVerdict.totalPrecipMm ?? 0)
  );

  const dayTabLabel = (idx: number, dateStr: string) => {
    if (locale === "vi") {
      if (idx === 0) return `Hôm nay (${formatLocalDateShort(dateStr, "vi")})`;
      if (idx === 1) return `Ngày mai (${formatLocalDateShort(dateStr, "vi")})`;
      return `Ngày kia (${formatLocalDateShort(dateStr, "vi")})`;
    }
    if (idx === 0) return `Today (${formatLocalDateShort(dateStr, "en")})`;
    if (idx === 1) return `Tomorrow (${formatLocalDateShort(dateStr, "en")})`;
    return formatWeekdayShort(dateStr, "en");
  };

  return (
    <section
      aria-label={
        locale === "vi"
          ? `Phân tích mưa chi tiết tại ${weather.location.name}`
          : `Detailed rain analysis for ${weather.location.name}`
      }
      className="atmos-panel overflow-hidden"
    >
      {/* Top verdict header */}
      <div className={cn("border-b border-line p-5", activeDay.rainVerdict.level === "high" && "bg-crit/5")}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-2">
                <IconRain className="h-4 w-4 text-accent" />
                {locale === "vi"
                  ? `Có mưa không? — ${weather.location.name}`
                  : `Will it rain? — ${weather.location.name}`}
              </span>
              <span
                className={cn(
                  "rounded-md border px-2.5 py-0.5 text-[11px] font-semibold",
                  tone.badge
                )}
              >
                {activeDay.rainVerdict.badge}
              </span>
            </div>

            <h2 className="mt-2 text-lg font-semibold text-ink sm:text-xl">
              {activeDay.rainVerdict.headline}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-2">
              {activeDay.rainVerdict.detail}
            </p>
            {activeDay.rainVerdict.fogNote ? (
              <p className="mt-1.5 text-xs text-temp">
                {activeDay.rainVerdict.fogNote}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-4 text-right tabular-nums">
              <div>
                <p className="text-[11px] text-ink-muted">
                  {locale === "vi" ? "Xác suất đỉnh" : "Peak chance"}
                </p>
                <p className="text-xl font-semibold text-ink">
                  {activeDay.rainVerdict.peakProbability !== null
                    ? `${activeDay.rainVerdict.peakProbability}%`
                    : "—"}
                </p>
              </div>
              <div className="border-l border-line pl-4">
                <p className="text-[11px] text-ink-muted">
                  {locale === "vi" ? `Tổng lượng (${pUnit})` : `Total (${pUnit})`}
                </p>
                <p className="text-xl font-semibold text-rain">
                  {activeDay.rainVerdict.totalPrecipMm !== null
                    ? `${convertPrecip(activeDay.rainVerdict.totalPrecipMm, units.precip)?.toFixed(units.precip === "in" ? 2 : 1)}`
                    : "—"}
                </p>
              </div>
            </div>

            <Link
              href="/radar"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 px-3 py-1.5 text-[11px] font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              <IconRadar className="h-3.5 w-3.5" />
              <span>
                {locale === "vi" ? "Kiểm tra radar thực tế" : "Check live radar"}
              </span>
            </Link>
          </div>
        </div>

        {/* Quick day switcher */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {quickDays.map((r, i) => {
            const active = safeIdx === i;
            return (
              <button
                key={r.date}
                type="button"
                onClick={() => setSelectedDayIdx(i)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-accent/50 bg-accent-soft text-accent"
                    : "border-line bg-surface-2/50 text-ink-2 hover:border-line-strong hover:text-ink"
                )}
              >
                {dayTabLabel(i, r.date)} ·{" "}
                <span className="font-mono tabular-nums">
                  {r.rainVerdict.peakProbability ?? 0}%
                </span>
              </button>
            );
          })}
          {safeIdx >= 3 ? (
            <span className="inline-flex items-center rounded-lg border border-accent/50 bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent">
              {formatWeekdayShort(activeDay.date, locale)} ({formatLocalDateShort(activeDay.date, locale)}) ·{" "}
              {activeDay.rainVerdict.peakProbability ?? 0}%
            </span>
          ) : null}
        </div>
      </div>

      {/* 4-session breakdown: Morning / Afternoon / Evening / Night */}
      {activeDay.rainVerdict.dayParts.length > 0 ? (
        <div className="grid grid-cols-1 divide-y divide-line border-b border-line sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
          {activeDay.rainVerdict.dayParts.map((part) => {
            const hasRain =
              (part.rainProbPeak ?? 0) >= 35 || (part.precipSumMm ?? 0) >= 0.3;
            return (
              <div
                key={part.key}
                className={cn(
                  "flex flex-col justify-between p-4",
                  hasRain && "bg-rain/5"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">{part.label}</p>
                    <p className="font-mono text-[10px] text-ink-muted">
                      {part.rangeLabel}
                    </p>
                  </div>
                  <WeatherIcon
                    code={part.dominantCode}
                    isDay={part.key === "morning" || part.key === "afternoon"}
                    className="h-5 w-5"
                  />
                </div>

                <div className="mt-3 flex items-baseline justify-between gap-2 tabular-nums">
                  <span className="text-xl font-semibold text-ink">
                    {formatTemp(part.tempAvg, units.temp)}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 font-mono text-xs font-medium",
                      hasRain ? "text-rain" : "text-ink-muted"
                    )}
                  >
                    <IconDroplets className="h-3 w-3" />
                    {part.rainProbPeak ?? 0}% ·{" "}
                    {part.precipSumMm !== null
                      ? `${convertPrecip(part.precipSumMm, units.precip)?.toFixed(units.precip === "in" ? 2 : 1)}${pUnit}`
                      : "—"}
                  </span>
                </div>

                <p className="mt-1.5 text-xs text-ink-2">{part.verdict}</p>

                <div className="mt-2.5 flex items-center justify-between text-[11px] text-ink-muted tabular-nums">
                  <span>
                    {locale === "vi" ? "Ẩm" : "RH"} {part.humidityAvg ?? "—"}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <IconAir className="h-3 w-3" />
                    {formatWind(part.windMax, units.wind, 0)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Rain window chips if any */}
      {activeDay.rainVerdict.windows.length > 0 ? (
        <div className="border-b border-line bg-surface-2/35 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-ink-2">
              {locale === "vi" ? "Khung giờ cần lưu ý mưa:" : "Rain watch windows:"}
            </span>
            {activeDay.rainVerdict.windows.map((w) => (
              <span
                key={w.label}
                className="rounded-md border border-rain/30 bg-rain/10 px-2.5 py-1 font-mono text-[11px] text-ink tabular-nums"
              >
                {w.label} · {w.peakProbability}% ·{" "}
                {convertPrecip(w.totalMm, units.precip)?.toFixed(units.precip === "in" ? 2 : 1)}{" "}
                {pUnit}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {/* 16-day Outlook Summary & interactive rain strip */}
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold text-ink-2">
              {locale === "vi"
                ? `Toàn cảnh ${outlook.horizonDays} ngày tới`
                : `${outlook.horizonDays}-day rain & thermal outlook`}
            </p>
            <p className="mt-1 text-sm text-ink">{outlook.headline}</p>
          </div>

          <div className="flex flex-wrap gap-3 text-xs tabular-nums">
            {outlook.coldestNight ? (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-2/60 px-2.5 py-1.5">
                <IconThermometerCold className="h-3.5 w-3.5 text-rain" />
                <span className="text-ink-2">
                  {locale === "vi" ? "Lạnh nhất" : "Coldest"}:{" "}
                  <strong className="text-ink">
                    {formatTemp(outlook.coldestNight.tempMin, units.temp)}
                  </strong>{" "}
                  ({formatLocalDateShort(outlook.coldestNight.date, locale)})
                </span>
              </div>
            ) : null}
            {outlook.warmestAfternoon ? (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-2/60 px-2.5 py-1.5">
                <IconSun className="h-3.5 w-3.5 text-temp" />
                <span className="text-ink-2">
                  {locale === "vi" ? "Ấm nhất" : "Warmest"}:{" "}
                  <strong className="text-ink">
                    {formatTemp(outlook.warmestAfternoon.tempMax, units.temp)}
                  </strong>{" "}
                  ({formatLocalDateShort(outlook.warmestAfternoon.date, locale)})
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Interactive 16-day rain probability + rainfall mini-bars */}
        <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1 atmos-scroll">
          {reports.map((r, i) => {
            const prob = r.rainVerdict.peakProbability ?? 0;
            const mm = r.rainVerdict.totalPrecipMm ?? 0;
            const barPct = Math.max(prob > 0 ? 6 : 2, Math.min(100, prob));
            const mmPct = mm > 0 ? Math.max(8, Math.min(100, (mm / maxDailyMm) * 100)) : 0;
            const rt = levelTone(r.rainVerdict.level);
            const selected = i === safeIdx;
            return (
              <button
                key={r.date}
                type="button"
                onClick={() => setSelectedDayIdx(i)}
                className={cn(
                  "flex min-w-[54px] flex-1 flex-col items-center rounded-xl border px-1.5 py-2 transition-colors",
                  selected
                    ? "border-accent/60 bg-accent-soft"
                    : "border-transparent bg-surface-2/40 hover:border-line hover:bg-surface-2"
                )}
                title={`${formatLocalDateShort(r.date, locale)}: ${r.rainVerdict.headline} (${prob}%, ${convertPrecip(mm, units.precip)?.toFixed(units.precip === "in" ? 2 : 1)} ${pUnit})`}
              >
                <span className="font-mono text-[10px] font-medium text-ink-2 tabular-nums">
                  {prob}%
                </span>
                <div className="relative my-1.5 flex h-14 w-full items-end justify-center gap-1">
                  <div
                    className="w-2 rounded-t"
                    style={{
                      height: `${barPct}%`,
                      backgroundColor: rt.bar,
                      opacity: 0.78,
                    }}
                  />
                  {mmPct > 0 ? (
                    <div
                      className="w-2 rounded-t bg-rain"
                      style={{ height: `${mmPct}%`, opacity: 0.9 }}
                    />
                  ) : null}
                </div>
                <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                  {mm > 0 ? `${convertPrecip(mm, units.precip)?.toFixed(units.precip === "in" ? 2 : 1)}` : "0"}
                </span>
                <span className="mt-0.5 text-[10px] font-medium text-ink tabular-nums">
                  {i === 0
                    ? locale === "vi"
                      ? "Nay"
                      : "Now"
                    : formatLocalDateShort(r.date, locale)}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-4 text-[10px] text-ink-muted">
          <span>
            {locale === "vi"
              ? `Nhấn từng ngày để xem chi tiết sáng / trưa / tối / đêm. Cột trái: xác suất mưa đỉnh (%). Cột xanh dương bên phải: tổng lượng mưa (${pUnit}).`
              : `Click any day for session-by-session breakdown. Left bar: peak probability (%). Right blue bar: total rainfall (${pUnit}).`}
          </span>
        </div>
      </div>
    </section>
  );
}
