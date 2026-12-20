"use client";

import { IconClose, IconPlus } from "@/components/icons/AtmosIcons";
import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { LocationSearch } from "@/components/layout/LocationSearch";
import { APP_CONFIG } from "@/config/app";
import { getWmoDescriptor } from "@/config/wmo";
import {
  convertTemp,
  convertWind,
  formatTempUnit,
  formatWindUnit,
} from "@/lib/calculations/units";
import {
  formatPercent,
  formatPressure,
  formatTemp,
  formatWind,
} from "@/lib/formatters/weather";
import { formatTimeInTimezone } from "@/lib/time/timezone";
import {
  useMultiCityAirQuality,
  useMultiCityWeather,
} from "@/hooks/useWeatherData";
import { useAtmosStore } from "@/stores/useAtmosStore";
import { cn } from "@/lib/utils";

const SERIES_COLORS = ["#38bdf8", "#f59e0b", "#34d399", "#818cf8"];

type MetricKey = "temperature" | "precipitationProbability" | "windSpeed" | "humidity";

export function ComparisonCenter() {
  const locale = useAtmosStore((s) => s.locale);
  const units = useAtmosStore((s) => s.units);
  const compareLocations = useAtmosStore((s) => s.compareLocations);
  const addCompareLocation = useAtmosStore((s) => s.addCompareLocation);
  const removeCompareLocation = useAtmosStore((s) => s.removeCompareLocation);

  const [metric, setMetric] = useState<MetricKey>("temperature");
  const [baseHourUtc] = useState(
    () => Math.floor(Date.now() / 3_600_000) * 3_600_000
  );

  const weatherQueries = useMultiCityWeather(compareLocations, 2);
  const aqQueries = useMultiCityAirQuality(compareLocations);

  // Align every city's hourly series by exact UTC hour bucket — never misalign local clocks!
  const syncedSeries = useMemo(() => {
    const rows: Array<Record<string, number | string | null>> = [];

    for (let h = 0; h < 24; h++) {
      const targetUtc = baseHourUtc + h * 3_600_000;
      const d = new Date(targetUtc);
      const utcLabel = `${String(d.getUTCHours()).padStart(2, "0")}:00 UTC`;
      const row: Record<string, number | string | null> = { label: utcLabel };

      compareLocations.forEach((loc, idx) => {
        const w = weatherQueries[idx]?.data;
        if (!w) {
          row[loc.id] = null;
          return;
        }
        // Match closest UTC instant within 30 minutes
        let matched = null;
        for (const hr of w.hourly) {
          if (Math.abs(hr.utcMs - targetUtc) <= 1_800_000) {
            matched = hr;
            break;
          }
        }
        if (!matched) {
          row[loc.id] = null;
          return;
        }
        if (metric === "temperature") {
          row[loc.id] = convertTemp(matched.temperature, units.temp);
        } else if (metric === "windSpeed") {
          row[loc.id] = convertWind(matched.windSpeed, units.wind);
        } else if (metric === "precipitationProbability") {
          row[loc.id] = matched.precipitationProbability;
        } else {
          row[loc.id] = matched.humidity;
        }
      });
      rows.push(row);
    }
    return rows;
  }, [baseHourUtc, compareLocations, weatherQueries, metric, units]);

  const metricOptions: Array<{ key: MetricKey; label: string; unit: string }> = [
    { key: "temperature", label: locale === "vi" ? "Nhiệt độ" : "Temperature", unit: formatTempUnit(units.temp) },
    { key: "precipitationProbability", label: locale === "vi" ? "Xác suất mưa" : "Rain chance", unit: "%" },
    { key: "windSpeed", label: locale === "vi" ? "Gió" : "Wind", unit: formatWindUnit(units.wind) },
    { key: "humidity", label: locale === "vi" ? "Độ ẩm" : "Humidity", unit: "%" },
  ];

  const activeMetric = metricOptions.find((m) => m.key === metric) ?? metricOptions[0]!;
  const canAddMore = compareLocations.length < APP_CONFIG.limits.maxCompareCities;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            {locale === "vi" ? "So sánh thành phố" : "City comparison"}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            {locale === "vi"
              ? "Đồng bộ tối đa 4 địa điểm theo cùng một mốc thời gian UTC (không trộn giờ địa phương)."
              : "Compares up to 4 cities synchronized to the same UTC instant."}
          </p>
        </div>

        {canAddMore ? (
          <LocationSearch
            compact
            onSelect={addCompareLocation}
            className="w-full sm:w-72"
            placeholder={locale === "vi" ? "Thêm thành phố để so sánh..." : "Add city to compare..."}
          />
        ) : (
          <span className="text-xs text-ink-muted">
            {locale === "vi" ? "Đã đạt tối đa 4 thành phố" : "Max 4 cities reached"}
          </span>
        )}
      </div>

      {/* Selected city pills + quick add chips */}
      <div className="flex flex-wrap items-center gap-2">
        {compareLocations.map((loc, idx) => (
          <span
            key={loc.id}
            className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink"
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
            />
            <span>{loc.name}</span>
            {compareLocations.length > 1 ? (
              <button
                type="button"
                onClick={() => removeCompareLocation(loc.id)}
                aria-label={`Remove ${loc.name}`}
                className="text-ink-muted hover:text-crit"
              >
                <IconClose className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </span>
        ))}
        {canAddMore
          ? APP_CONFIG.presetCities
              .filter((c) => !compareLocations.some((l) => l.id === c.id))
              .slice(0, 3)
              .map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => addCompareLocation(c)}
                  className="inline-flex items-center gap-1 rounded-full border border-dashed border-line-strong px-3 py-1.5 text-xs text-ink-2 transition-colors hover:border-accent hover:text-accent"
                >
                  <IconPlus className="h-3 w-3" />
                  <span>{c.name}</span>
                </button>
              ))
          : null}
      </div>

      {/* Synchronized comparison chart */}
      <section className="atmos-panel p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink">
              {activeMetric.label} ({activeMetric.unit}) · 24h UTC
            </h2>
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl border border-line bg-surface-2/50 p-1">
            {metricOptions.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setMetric(m.key)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                  metric === m.key
                    ? "bg-surface text-accent shadow-xs"
                    : "text-ink-muted hover:text-ink"
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-[280px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={syncedSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="var(--atmos-border)" strokeDasharray="3 4" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                minTickGap={34}
              />
              <YAxis
                tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--atmos-elevated)",
                  borderColor: "var(--atmos-border-strong)",
                  borderRadius: "10px",
                  color: "var(--atmos-text)",
                  fontSize: "12px",
                }}
              />
              {compareLocations.map((loc, idx) => (
                <Line
                  key={loc.id}
                  type="monotone"
                  dataKey={loc.id}
                  name={loc.name}
                  stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                  strokeWidth={2.2}
                  dot={false}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Side-by-side current snapshot table */}
      <section className="atmos-panel overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-ink-muted">
              <th className="px-5 py-3 font-medium">
                {locale === "vi" ? "Chỉ số" : "Metric"}
              </th>
              {compareLocations.map((loc, idx) => (
                <th key={loc.id} className="px-5 py-3 font-semibold text-ink">
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
                    />
                    {loc.name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line tabular-nums">
            <tr>
              <td className="px-5 py-3 text-xs text-ink-2">
                {locale === "vi" ? "Giờ địa phương" : "Local time"}
              </td>
              {compareLocations.map((loc, idx) => {
                const w = weatherQueries[idx]?.data;
                return (
                  <td key={loc.id} className="px-5 py-3 font-mono text-xs text-ink">
                    {w
                      ? `${formatTimeInTimezone(new Date(), w.location.timezone, locale)} (${w.location.timezoneAbbreviation})`
                      : "—"}
                  </td>
                );
              })}
            </tr>
            <tr>
              <td className="px-5 py-3 text-xs text-ink-2">
                {locale === "vi" ? "Trạng thái" : "Condition"}
              </td>
              {compareLocations.map((loc, idx) => {
                const w = weatherQueries[idx]?.data;
                return (
                  <td key={loc.id} className="px-5 py-3 text-xs text-ink">
                    {w ? getWmoDescriptor(w.current.weatherCode).label[locale] : "—"}
                  </td>
                );
              })}
            </tr>
            <tr>
              <td className="px-5 py-3 text-xs text-ink-2">
                {locale === "vi" ? "Nhiệt độ" : "Temperature"}
              </td>
              {compareLocations.map((loc, idx) => (
                <td key={loc.id} className="px-5 py-3 font-semibold text-ink">
                  {formatTemp(weatherQueries[idx]?.data?.current.temperature ?? null, units.temp)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="px-5 py-3 text-xs text-ink-2">
                {locale === "vi" ? "Cảm nhận" : "Feels like"}
              </td>
              {compareLocations.map((loc, idx) => (
                <td key={loc.id} className="px-5 py-3 text-ink-2">
                  {formatTemp(weatherQueries[idx]?.data?.current.feelsLike ?? null, units.temp)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="px-5 py-3 text-xs text-ink-2">
                {locale === "vi" ? "Độ ẩm" : "Humidity"}
              </td>
              {compareLocations.map((loc, idx) => (
                <td key={loc.id} className="px-5 py-3 text-ink">
                  {formatPercent(weatherQueries[idx]?.data?.current.humidity ?? null)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="px-5 py-3 text-xs text-ink-2">
                {locale === "vi" ? "Gió" : "Wind"}
              </td>
              {compareLocations.map((loc, idx) => (
                <td key={loc.id} className="px-5 py-3 text-ink">
                  {formatWind(weatherQueries[idx]?.data?.current.windSpeed ?? null, units.wind)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="px-5 py-3 text-xs text-ink-2">
                {locale === "vi" ? "Áp suất" : "Pressure"}
              </td>
              {compareLocations.map((loc, idx) => (
                <td key={loc.id} className="px-5 py-3 text-ink">
                  {formatPressure(weatherQueries[idx]?.data?.current.pressureMsl ?? null, units.pressure)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="px-5 py-3 text-xs text-ink-2">US AQI / EAQI</td>
              {compareLocations.map((loc, idx) => {
                const aq = aqQueries[idx]?.data?.current;
                return (
                  <td key={loc.id} className="px-5 py-3 font-mono text-xs text-ink">
                    {aq?.usAqi != null ? Math.round(aq.usAqi) : "—"} /{" "}
                    {aq?.europeanAqi != null ? Math.round(aq.europeanAqi) : "—"}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  );
}
