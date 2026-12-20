"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ErrorPanel, SkeletonBlock } from "@/components/ui/StateViews";
import {
  convertPrecip,
  convertTemp,
  convertWind,
  formatPrecipUnit,
  formatTempUnit,
  formatWindUnit,
} from "@/lib/calculations/units";
import { formatLocalDateShort } from "@/lib/time/timezone";
import { useHistoryQuery } from "@/hooks/useWeatherData";
import { useAtmosStore } from "@/stores/useAtmosStore";
import { cn } from "@/lib/utils";

function isoDaysAgo(daysAgo: number): string {
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  return d.toISOString().slice(0, 10);
}

export function HistoryCenter() {
  const locale = useAtmosStore((s) => s.locale);
  const units = useAtmosStore((s) => s.units);
  const currentLocation = useAtmosStore((s) => s.currentLocation);

  // ERA5 archive typically lags ~5 days behind today
  const [startDate, setStartDate] = useState(() => isoDaysAgo(35));
  const [endDate, setEndDate] = useState(() => isoDaysAgo(6));

  const dateValidationError = useMemo(() => {
    const s = Date.parse(startDate);
    const e = Date.parse(endDate);
    if (Number.isNaN(s) || Number.isNaN(e)) {
      return locale === "vi" ? "Ngày không hợp lệ." : "Invalid date format.";
    }
    if (s > e) {
      return locale === "vi"
        ? "Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc."
        : "Start date must be on or before end date.";
    }
    const diffDays = (e - s) / 86_400_000;
    if (diffDays > 180) {
      return locale === "vi"
        ? "Khoảng thời gian tối đa là 180 ngày."
        : "Maximum date range is 180 days.";
    }
    return null;
  }, [startDate, endDate, locale]);

  const { data: history, isLoading, isError, error, refetch } = useHistoryQuery(
    dateValidationError ? null : currentLocation,
    startDate,
    endDate
  );

  const chartData = useMemo(() => {
    if (!history) return [];
    return history.daily.map((d) => ({
      date: formatLocalDateShort(d.date, locale),
      tempMax: convertTemp(d.tempMax, units.temp),
      tempMean: convertTemp(d.tempMean, units.temp),
      tempMin: convertTemp(d.tempMin, units.temp),
      precip: convertPrecip(d.precipitationSum, units.precip),
      windMax: convertWind(d.windSpeedMax, units.wind),
      humidity: d.humidityMean,
    }));
  }, [history, units, locale]);

  const applyPreset = (days: number) => {
    setEndDate(isoDaysAgo(6));
    setStartDate(isoDaysAgo(6 + days));
  };

  const tUnit = formatTempUnit(units.temp);
  const pUnit = formatPrecipUnit(units.precip);
  const wUnit = formatWindUnit(units.wind);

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
            {locale === "vi" ? "Lịch sử khí tượng" : "Historical weather"}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            {currentLocation.name} ·{" "}
            <span className="font-mono text-xs text-ink-muted">
              ERA5 Reanalysis (Open-Meteo Archive)
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => applyPreset(d)}
              className={cn(
                "rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
              )}
            >
              {d} {locale === "vi" ? "ngày" : "d"}
            </button>
          ))}
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 font-mono text-xs text-ink"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="End date"
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 font-mono text-xs text-ink"
          />
        </div>
      </div>

      {/* Reanalysis scientific distinction banner */}
      <p className="rounded-xl border border-accent/25 bg-accent-soft px-4 py-2.5 text-xs leading-relaxed text-ink">
        {locale === "vi"
          ? "Phân biệt nguồn dữ liệu: Số liệu dưới đây là dữ liệu tái phân tích khí quyển (ERA5 Reanalysis) do Open-Meteo cung cấp, không phải bản ghi đo trực tiếp từ trạm quan trắc cục bộ tại điểm."
          : "Dataset note: Values shown are ERA5 atmospheric reanalysis via Open-Meteo Archive, not direct ground-station observations."}
      </p>

      {dateValidationError ? (
        <ErrorPanel
          title={locale === "vi" ? "Khoảng ngày chưa hợp lệ" : "Invalid date range"}
          message={dateValidationError}
          retryLabel={locale === "vi" ? "Đặt lại 30 ngày" : "Reset 30d"}
          onRetry={() => applyPreset(30)}
        />
      ) : isLoading && !history ? (
        <div className="space-y-4">
          <SkeletonBlock className="h-72 w-full" />
          <SkeletonBlock className="h-64 w-full" />
        </div>
      ) : isError && !history ? (
        <ErrorPanel
          title={locale === "vi" ? "Không tải được lịch sử" : "History unavailable"}
          message={error instanceof Error ? error.message : "Failed to load archive"}
          retryLabel={locale === "vi" ? "Thử lại" : "Retry"}
          onRetry={() => refetch()}
        />
      ) : history ? (
        <>
          <section className="atmos-panel p-5">
            <h2 className="text-base font-semibold text-ink">
              {locale === "vi"
                ? `Biến thiên nhiệt độ ngày (${tUnit})`
                : `Daily temperature range (${tUnit})`}
            </h2>
            <div className="mt-4 h-[270px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="var(--atmos-border)" strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={22} />
                  <YAxis tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="tempMax" name={locale === "vi" ? "Cao nhất" : "Max"} stroke="var(--atmos-temp)" strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="tempMean" name={locale === "vi" ? "Trung bình" : "Mean"} stroke="var(--atmos-accent)" strokeWidth={1.8} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="tempMin" name={locale === "vi" ? "Thấp nhất" : "Min"} stroke="var(--atmos-rain)" strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="atmos-panel p-5">
              <h2 className="text-base font-semibold text-ink">
                {locale === "vi" ? `Tổng lượng mưa (${pUnit})` : `Daily precipitation (${pUnit})`}
              </h2>
              <div className="mt-4 h-[220px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="var(--atmos-border)" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={22} />
                    <YAxis tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="precip" name={pUnit} fill="var(--atmos-rain)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="atmos-panel p-5">
              <h2 className="text-base font-semibold text-ink">
                {locale === "vi" ? `Gió cực đại ngày (${wUnit})` : `Daily max wind (${wUnit})`}
              </h2>
              <div className="mt-4 h-[220px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="var(--atmos-border)" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={22} />
                    <YAxis tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="windMax" name={wUnit} stroke="var(--atmos-ok)" strokeWidth={2} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
