"use client";

import { IconDroplets } from "@/components/icons/AtmosIcons";
import {
  Area,
  AreaChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { WeatherIcon } from "@/components/ui/WeatherIcon";
import { getMessages } from "@/config/i18n";
import { convertTemp } from "@/lib/calculations/units";
import { formatTemp } from "@/lib/formatters/weather";
import { extractClockHHMM } from "@/lib/time/timezone";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type { HourlyForecast } from "@/types/weather";
import { cn } from "@/lib/utils";

export function HourlyTimeline({
  hours,
  selectedIdx,
  onSelectHour,
}: {
  hours: HourlyForecast[];
  selectedIdx: number;
  onSelectHour: (idx: number) => void;
}) {
  const locale = useAtmosStore((s) => s.locale);
  const units = useAtmosStore((s) => s.units);
  const t = getMessages(locale).home;

  const visible = hours.slice(0, 24);
  const chartData = visible.map((h, i) => ({
    idx: i,
    label: i === 0 ? (locale === "vi" ? "Nay" : "Now") : extractClockHHMM(h.time),
    temp: convertTemp(h.temperature, units.temp),
    rainProb: h.precipitationProbability,
  }));

  const selectedPoint = chartData[selectedIdx];

  return (
    <section className="atmos-panel flex flex-col p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">{t.hourlyTitle}</h2>
          <p className="mt-0.5 text-xs text-ink-muted">{t.hourlySubtitle}</p>
        </div>
        <span className="font-mono text-[11px] text-ink-muted tabular-nums">
          24h · °{units.temp.toUpperCase()}
        </span>
      </div>

      {/* Synchronized temperature spark area */}
      <div className="mb-3 h-[132px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
            onClick={(state) => {
              if (state && typeof state.activeTooltipIndex === "number") {
                onSelectHour(state.activeTooltipIndex);
              }
            }}
          >
            <defs>
              <linearGradient id="hourlyTempGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--atmos-accent)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--atmos-accent)" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="label"
              tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              interval={3}
            />
            <YAxis
              tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              domain={["dataMin - 2", "dataMax + 2"]}
              width={40}
              tickFormatter={(v: unknown) =>
                typeof v === "number" ? `${Math.round(v)}°` : ""
              }
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "var(--atmos-elevated)",
                borderColor: "var(--atmos-border-strong)",
                borderRadius: "10px",
                color: "var(--atmos-text)",
                fontSize: "12px",
              }}
              formatter={(value: unknown) => [
                typeof value === "number"
                  ? `${value.toFixed(1)}°${units.temp.toUpperCase()}`
                  : "—",
                locale === "vi" ? "Nhiệt độ" : "Temperature",
              ]}
            />
            <Area
              type="monotone"
              dataKey="temp"
              stroke="var(--atmos-accent)"
              strokeWidth={2.2}
              fill="url(#hourlyTempGrad)"
              isAnimationActive={false}
              connectNulls={false}
            />
            {selectedPoint && selectedPoint.temp !== null ? (
              <ReferenceDot
                x={selectedPoint.label}
                y={selectedPoint.temp}
                r={5}
                fill="var(--atmos-accent)"
                stroke="var(--atmos-surface)"
                strokeWidth={2}
              />
            ) : null}
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Horizontal clickable hour strip */}
      <div
        role="listbox"
        aria-label={t.hourlyTitle}
        className="flex gap-1.5 overflow-x-auto pb-2 atmos-scroll"
      >
        {visible.map((h, i) => {
          const active = i === selectedIdx;
          const label =
            i === 0 ? (locale === "vi" ? "Nay" : "Now") : extractClockHHMM(h.time);
          return (
            <button
              key={h.time}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => onSelectHour(i)}
              className={cn(
                "flex min-w-[66px] shrink-0 flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 transition-colors",
                active
                  ? "border-accent/50 bg-accent-soft text-ink"
                  : "border-transparent bg-surface-2/45 text-ink-2 hover:border-line hover:bg-surface-2 hover:text-ink"
              )}
            >
              <span className="font-mono text-[11px] font-medium tabular-nums">
                {label}
              </span>
              <WeatherIcon
                code={h.weatherCode}
                isDay={h.isDay}
                className="h-5 w-5"
              />
              <span className="text-sm font-semibold tabular-nums">
                {formatTemp(h.temperature, units.temp, { showUnit: false })}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 text-[10px] tabular-nums",
                  (h.precipitationProbability ?? 0) >= 35
                    ? "text-rain font-medium"
                    : "text-ink-muted"
                )}
              >
                <IconDroplets className="h-2.5 w-2.5" aria-hidden="true" />
                {h.precipitationProbability !== null
                  ? `${h.precipitationProbability}%`
                  : "—"}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
