"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { WindCompass } from "@/components/charts/WindCompass";
import { ErrorPanel, SkeletonBlock } from "@/components/ui/StateViews";
import { DailyForecastList } from "@/components/weather/DailyForecastList";
import { ModelComparisonPanel } from "@/components/weather/ModelComparisonPanel";
import { RainDetailPanel } from "@/components/weather/RainDetailPanel";
import {
  analyzeDeltas,
  analyzeRainWindows,
  analyzeWind,
  buildTemperatureSeriesWithTrend,
  findCurrentHourIndex,
} from "@/engines/forecast-engine";
import {
  convertPrecip,
  convertPressure,
  convertTemp,
  convertWind,
  degreesToCompass,
  formatPrecipUnit,
  formatPressureUnit,
  formatTempUnit,
  formatWindUnit,
} from "@/lib/calculations/units";
import { extractClockHHMM, formatLocalDateShort } from "@/lib/time/timezone";
import { useWeatherQuery } from "@/hooks/useWeatherData";
import { useAtmosStore } from "@/stores/useAtmosStore";
import { cn } from "@/lib/utils";

type RangeKey = "24h" | "48h" | "7d" | "14d";

export function ForecastCenter() {
  const locale = useAtmosStore((s) => s.locale);
  const units = useAtmosStore((s) => s.units);
  const currentLocation = useAtmosStore((s) => s.currentLocation);
  const [range, setRange] = useState<RangeKey>("48h");
  const [showSmoothed, setShowSmoothed] = useState(true);

  const { data: weather, isLoading, isError, error, refetch } =
    useWeatherQuery(currentLocation, 16);

  const hoursCount =
    range === "24h" ? 24 : range === "48h" ? 48 : range === "7d" ? 168 : 336;

  const derived = useMemo(() => {
    if (!weather) return null;
    const startIdx = findCurrentHourIndex(weather.hourly);
    const slice = weather.hourly.slice(startIdx, startIdx + hoursCount);
    const withTrend = buildTemperatureSeriesWithTrend(slice);

    const step = hoursCount > 96 ? 3 : 1;
    const chartData = withTrend
      .filter((_, i) => i % step === 0)
      .map((item, idx) => {
        const orig = slice[idx * step];
        const datePart = orig?.time.split("T")[0] ?? "";
        const timeLabel =
          hoursCount <= 48
            ? extractClockHHMM(item.time)
            : `${formatLocalDateShort(datePart, locale)} ${extractClockHHMM(item.time)}`;
        return {
          label: timeLabel,
          temp: convertTemp(item.temperatureRaw, units.temp),
          feelsLike: convertTemp(item.feelsLikeRaw, units.temp),
          smoothed: convertTemp(item.temperatureSmoothed, units.temp),
          rainProb: orig?.precipitationProbability ?? null,
          rainMm: convertPrecip(orig?.precipitation ?? null, units.precip),
          wind: convertWind(orig?.windSpeed ?? null, units.wind),
          gust: convertWind(orig?.windGusts ?? null, units.wind),
          pressure: convertPressure(orig?.pressureMsl ?? null, units.pressure),
          humidity: orig?.humidity ?? null,
          dewPoint: convertTemp(orig?.dewPoint ?? null, units.temp),
          cloudLow: orig?.cloudCoverLow ?? null,
          cloudMid: orig?.cloudCoverMid ?? null,
          cloudHigh: orig?.cloudCoverHigh ?? null,
        };
      });

    return {
      chartData,
      tempDeltas: analyzeDeltas({
        hourly: weather.hourly,
        startIdx,
        selector: (h) => h.temperature,
        steadyThreshold: 0.8,
      }),
      pressureDeltas: analyzeDeltas({
        hourly: weather.hourly,
        startIdx,
        selector: (h) => h.pressureMsl,
        steadyThreshold: 1.2,
      }),
      rainWindows: analyzeRainWindows(weather.hourly, startIdx),
      windSummary: analyzeWind(weather.hourly, startIdx, 24),
    };
  }, [weather, hoursCount, units, locale]);

  if (isLoading && !weather) {
    return (
      <div className="space-y-5">
        <SkeletonBlock className="h-16 w-full" />
        <SkeletonBlock className="h-72 w-full" />
        <SkeletonBlock className="h-72 w-full" />
      </div>
    );
  }

  if (isError && !weather) {
    return (
      <ErrorPanel
        title={locale === "vi" ? "Lỗi tải dự báo" : "Forecast unavailable"}
        message={error instanceof Error ? error.message : "Failed to load forecast"}
        retryLabel={locale === "vi" ? "Thử lại" : "Retry"}
        onRetry={() => refetch()}
      />
    );
  }

  if (!weather || !derived) return null;

  const ranges: Array<{ key: RangeKey; label: string }> = [
    { key: "24h", label: locale === "vi" ? "24 giờ" : "24h" },
    { key: "48h", label: locale === "vi" ? "48 giờ" : "48h" },
    { key: "7d", label: locale === "vi" ? "7 ngày" : "7d" },
    { key: "14d", label: locale === "vi" ? "14 ngày" : "14d" },
  ];

  const tUnit = formatTempUnit(units.temp);
  const pUnit = formatPrecipUnit(units.precip);
  const wUnit = formatWindUnit(units.wind);
  const prUnit = formatPressureUnit(units.pressure);

  const tooltipStyle = {
    backgroundColor: "var(--atmos-elevated)",
    borderColor: "var(--atmos-border-strong)",
    borderRadius: "10px",
    color: "var(--atmos-text)",
    fontSize: "12px",
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            {locale === "vi" ? "Trung tâm dự báo" : "Forecast center"}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            {weather.location.name} ·{" "}
            <span className="font-mono text-xs text-ink-muted">
              Open-Meteo ({weather.location.timezoneAbbreviation})
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-line bg-surface p-1">
            {ranges.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setRange(r.key)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  range === r.key
                    ? "bg-accent-soft text-accent"
                    : "text-ink-muted hover:text-ink"
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Rain verdict & 16-day detailed outlook */}
      <RainDetailPanel key={`fc-rain-${currentLocation.id}`} weather={weather} />

      {/* 4-model NWP comparison */}
      <ModelComparisonPanel location={currentLocation} />

      {/* Delta telemetry strip */}
      <div className="atmos-panel grid grid-cols-2 divide-x divide-y divide-line md:grid-cols-4 md:divide-y-0">
        {derived.tempDeltas.map((td) => {
          const pd = derived.pressureDeltas.find((p) => p.hoursAhead === td.hoursAhead);
          const tempVal =
            td.delta !== null
              ? `${td.delta > 0 ? "+" : ""}${(units.temp === "f" ? td.delta * 1.8 : td.delta).toFixed(1)}${tUnit}`
              : "—";
          const presVal =
            pd?.delta != null
              ? `${pd.delta > 0 ? "+" : ""}${convertPressure(pd.delta, units.pressure)?.toFixed(units.pressure === "inhg" ? 2 : 1)} ${prUnit}`
              : "—";
          return (
            <div key={td.hoursAhead} className="p-4">
              <p className="font-mono text-xs text-ink-muted">
                +{td.hoursAhead} {locale === "vi" ? "giờ" : "h"}
              </p>
              <p className="mt-1.5 text-lg font-semibold text-ink tabular-nums">
                {tempVal}
              </p>
              <p className="mt-0.5 text-xs text-ink-2 tabular-nums">
                {locale === "vi" ? "Áp suất" : "Pressure"}: {presVal}
              </p>
            </div>
          );
        })}
      </div>

      {/* Temperature & Feels Like chart */}
      <section className="atmos-panel p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink">
              {locale === "vi"
                ? `Nhiệt độ & cảm nhận (${tUnit})`
                : `Temperature & feels like (${tUnit})`}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {locale === "vi"
                ? "Phân biệt dữ liệu gốc và đường trung bình trượt 3 giờ để không mất đột biến thật."
                : "Distinguishes raw forecast values from a 3-hour moving average."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSmoothed((v) => !v)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
              showSmoothed
                ? "border-accent/40 bg-accent-soft text-accent"
                : "border-line text-ink-2 hover:text-ink"
            )}
          >
            {locale === "vi" ? "Đường xu hướng mượt" : "Smoothed trend"}
          </button>
        </div>

        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={derived.chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid stroke="var(--atmos-border)" strokeDasharray="3 4" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                minTickGap={28}
              />
              <YAxis
                tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                domain={["auto", "auto"]}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                type="monotone"
                dataKey="temp"
                name={locale === "vi" ? `Nhiệt độ (${tUnit})` : `Temp (${tUnit})`}
                stroke="var(--atmos-temp)"
                strokeWidth={2.2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="feelsLike"
                name={locale === "vi" ? `Cảm nhận (${tUnit})` : `Feels like (${tUnit})`}
                stroke="var(--atmos-accent)"
                strokeWidth={1.6}
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
              />
              {showSmoothed ? (
                <Line
                  type="monotone"
                  dataKey="smoothed"
                  name={locale === "vi" ? "Trung bình trượt 3h" : "3h moving avg"}
                  stroke="var(--atmos-accent-secondary)"
                  strokeWidth={1.8}
                  dot={false}
                  isAnimationActive={false}
                />
              ) : null}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Rain windows + Composed Rain Chart */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="atmos-panel p-5 lg:col-span-8">
          <h2 className="text-base font-semibold text-ink">
            {locale === "vi"
              ? `Xác suất mưa (%) & lượng mưa (${pUnit})`
              : `Precipitation chance (%) & volume (${pUnit})`}
          </h2>
          <p className="mt-0.5 mb-4 text-xs text-ink-muted">
            {locale === "vi"
              ? "Hai trục đo riêng biệt: cột biểu thị lượng mưa và đường biểu thị xác suất theo giờ."
              : "Separate axes: bars show volume and line shows hourly probability."}
          </p>
          <div className="h-[250px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={derived.chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="var(--atmos-border)" strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={28}
                />
                <YAxis
                  yAxisId="left"
                  domain={[0, 100]}
                  tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  unit="%"
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  yAxisId="right"
                  dataKey="rainMm"
                  name={`${locale === "vi" ? "Lượng mưa" : "Volume"} (${pUnit})`}
                  fill="var(--atmos-rain)"
                  opacity={0.75}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="rainProb"
                  name={locale === "vi" ? "Xác suất (%)" : "Probability (%)"}
                  stroke="var(--atmos-accent)"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="atmos-panel p-5 lg:col-span-4">
          <h2 className="text-base font-semibold text-ink">
            {locale === "vi" ? "Cửa sổ nguy cơ mưa" : "Rain risk windows"}
          </h2>
          <p className="mt-0.5 mb-3 text-xs text-ink-muted">
            {locale === "vi"
              ? "Kết hợp xác suất trung bình, thời điểm đỉnh và tổng lượng mưa."
              : "Combines mean probability, peak hour, and accumulated volume."}
          </p>
          <div className="divide-y divide-line">
            {derived.rainWindows.map((rw) => (
              <div key={rw.horizonHours} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-ink">
                    {locale === "vi"
                      ? `${rw.horizonHours} giờ tới`
                      : `Next ${rw.horizonHours}h`}
                  </p>
                  <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                    {locale === "vi" ? "Đỉnh" : "Peak"}:{" "}
                    {rw.peakProbability !== null
                      ? `${rw.peakProbability}% (${extractClockHHMM(rw.peakHourLocal)})`
                      : "—"}
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-medium text-ink">
                    {rw.averageProbability !== null ? `TB ${rw.averageProbability}%` : "—"}
                  </p>
                  <p className="text-[11px] text-rain">
                    {rw.totalPrecipitationMm !== null
                      ? `${convertPrecip(rw.totalPrecipitationMm, units.precip)?.toFixed(units.precip === "in" ? 2 : 1)} ${pUnit}`
                      : "—"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Wind Compass + Speed Chart */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="atmos-panel flex flex-col justify-between p-5 lg:col-span-4">
          <div>
            <h2 className="text-base font-semibold text-ink">
              {locale === "vi" ? "La bàn gió" : "Wind compass"}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {locale === "vi"
                ? "Hướng chuyển động quay theo cung ngắn nhất."
                : "Rotates via shortest angular path."}
            </p>
          </div>
          <div className="my-4">
            <WindCompass
              directionDeg={weather.current.windDirection}
              speedKmh={weather.current.windSpeed}
              gustKmh={weather.current.windGusts}
              unit={units.wind}
              locale={locale}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs tabular-nums">
            <div>
              <span className="text-ink-muted">
                {locale === "vi" ? "TB 24h" : "24h avg"}
              </span>
              <p className="font-semibold text-ink">
                {derived.windSummary.averageSpeedKmh !== null
                  ? `${convertWind(derived.windSummary.averageSpeedKmh, units.wind)?.toFixed(1)} ${wUnit}`
                  : "—"}
              </p>
            </div>
            <div>
              <span className="text-ink-muted">
                {locale === "vi" ? "Chủ đạo" : "Dominant"}
              </span>
              <p className="font-semibold text-ink">
                {derived.windSummary.dominantDirectionDeg !== null
                  ? `${degreesToCompass(derived.windSummary.dominantDirectionDeg, locale)} (${derived.windSummary.dominantDirectionDeg}°)`
                  : "—"}
              </p>
            </div>
          </div>
        </section>

        <section className="atmos-panel p-5 lg:col-span-8">
          <h2 className="text-base font-semibold text-ink">
            {locale === "vi"
              ? `Tốc độ gió & gió giật (${wUnit})`
              : `Wind speed & gusts (${wUnit})`}
          </h2>
          <div className="mt-4 h-[250px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={derived.chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="var(--atmos-border)" strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={28}
                />
                <YAxis
                  tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="gust"
                  name={locale === "vi" ? `Gió giật (${wUnit})` : `Gust (${wUnit})`}
                  stroke="var(--atmos-warning)"
                  fill="var(--atmos-warning)"
                  fillOpacity={0.12}
                  strokeWidth={1.6}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="wind"
                  name={locale === "vi" ? `Gió TB (${wUnit})` : `Wind (${wUnit})`}
                  stroke="var(--atmos-accent)"
                  fill="var(--atmos-accent)"
                  fillOpacity={0.18}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Pressure + Cloud Layers */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="atmos-panel p-5">
          <h2 className="text-base font-semibold text-ink">
            {locale === "vi"
              ? `Áp suất khí quyển (${prUnit})`
              : `Atmospheric pressure (${prUnit})`}
          </h2>
          <p className="mt-0.5 mb-3 text-xs text-ink-muted">
            {locale === "vi"
              ? "Không suy đoán bão từ một mốc áp suất đơn lẻ."
              : "Trend context only; never infers storms from one reading."}
          </p>
          <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={derived.chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="var(--atmos-border)" strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={30}
                />
                <YAxis
                  domain={["auto", "auto"]}
                  tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="pressure"
                  name={prUnit}
                  stroke="var(--atmos-ok)"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="atmos-panel p-5">
          <h2 className="text-base font-semibold text-ink">
            {locale === "vi" ? "Tầng mây thấp / trung / cao (%)" : "Cloud layers (%)"}
          </h2>
          <p className="mt-0.5 mb-3 text-xs text-ink-muted">
            {locale === "vi"
              ? "Dữ liệu này cũng được cấp trực tiếp cho các lớp mây 3D ở trang chủ."
              : "These three altitudes directly drive the hero 3D cloud layers."}
          </p>
          <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={derived.chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="var(--atmos-border)" strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={30}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="cloudLow" name={locale === "vi" ? "Mây thấp" : "Low"} stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.14} strokeWidth={1.6} isAnimationActive={false} />
                <Area type="monotone" dataKey="cloudMid" name={locale === "vi" ? "Mây trung" : "Mid"} stroke="#818cf8" fill="#818cf8" fillOpacity={0.12} strokeWidth={1.5} isAnimationActive={false} />
                <Area type="monotone" dataKey="cloudHigh" name={locale === "vi" ? "Mây cao" : "High"} stroke="#94a3b8" fill="#94a3b8" fillOpacity={0.1} strokeWidth={1.4} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Full expandable multi-day breakdown */}
      <DailyForecastList key={`fc-daily-${currentLocation.id}`} weather={weather} />

      {/* Honest limitation note on deterministic vs ensemble uncertainty */}
      <p className="rounded-xl border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-ink-muted">
        {locale === "vi"
          ? "Lưu ý khoa học: Bảng đối chiếu phía trên so sánh 4 mô hình tất định độc lập (ECMWF, GFS, ICON, JMA) qua Open-Meteo để hiển thị độ phân tán thực tế giữa các nguồn. Hệ thống không tự gán điểm xác suất tin cậy khi chưa dùng bộ dữ liệu ensemble đầy đủ."
          : "Methodology note: The comparison above pulls 4 independent deterministic NWP models (ECMWF, GFS, ICON, JMA) via Open-Meteo to expose real inter-model spread rather than a fabricated confidence score."}
      </p>
    </div>
  );
}
