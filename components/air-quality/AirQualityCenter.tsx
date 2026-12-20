"use client";

import { useMemo } from "react";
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
import { useAirQualityQuery, useMultiCityAirQuality } from "@/hooks/useWeatherData";
import { extractClockHHMM, formatAgeLabel } from "@/lib/time/timezone";
import { useAtmosStore } from "@/stores/useAtmosStore";

function classifyUsAqi(aqi: number | null, locale: "vi" | "en") {
  if (aqi === null) return { label: "—", color: "var(--atmos-text-muted)" };
  if (aqi <= 50) return { label: locale === "vi" ? "Tốt" : "Good", color: "var(--atmos-ok)" };
  if (aqi <= 100) return { label: locale === "vi" ? "Trung bình" : "Moderate", color: "var(--atmos-temp)" };
  if (aqi <= 150) return { label: locale === "vi" ? "Nhạy cảm" : "Sensitive groups", color: "var(--atmos-warning)" };
  if (aqi <= 200) return { label: locale === "vi" ? "Kém" : "Unhealthy", color: "var(--atmos-critical)" };
  return { label: locale === "vi" ? "Rất kém" : "Very unhealthy", color: "#ef4444" };
}

function classifyEuAqi(aqi: number | null, locale: "vi" | "en") {
  if (aqi === null) return { label: "—", color: "var(--atmos-text-muted)" };
  if (aqi <= 20) return { label: locale === "vi" ? "Tốt" : "Good", color: "var(--atmos-ok)" };
  if (aqi <= 40) return { label: locale === "vi" ? "Khá" : "Fair", color: "#84cc16" };
  if (aqi <= 60) return { label: locale === "vi" ? "Trung bình" : "Moderate", color: "var(--atmos-temp)" };
  if (aqi <= 80) return { label: locale === "vi" ? "Kém" : "Poor", color: "var(--atmos-warning)" };
  return { label: locale === "vi" ? "Rất kém" : "Very poor", color: "var(--atmos-critical)" };
}

export function AirQualityCenter() {
  const locale = useAtmosStore((s) => s.locale);
  const currentLocation = useAtmosStore((s) => s.currentLocation);
  const savedLocations = useAtmosStore((s) => s.savedLocations);

  const { data: aq, isLoading, isError, error, refetch } =
    useAirQualityQuery(currentLocation);
  const multiAq = useMultiCityAirQuality(savedLocations.slice(0, 6));

  const hourlyData = useMemo(() => {
    if (!aq) return [];
    return aq.hourly.slice(0, 36).map((h) => ({
      label: extractClockHHMM(h.time),
      usAqi: h.usAqi,
      euAqi: h.europeanAqi,
      pm25: h.pm2_5,
      pm10: h.pm10,
      ozone: h.ozone,
    }));
  }, [aq]);

  const cityCompare = savedLocations.slice(0, 6).map((loc, idx) => ({
    city: loc.name,
    usAqi: multiAq[idx]?.data?.current.usAqi ?? null,
    pm25: multiAq[idx]?.data?.current.pm2_5 ?? null,
  }));

  if (isLoading && !aq) {
    return (
      <div className="space-y-5">
        <SkeletonBlock className="h-44 w-full" />
        <SkeletonBlock className="h-72 w-full" />
      </div>
    );
  }

  if (isError && !aq) {
    return (
      <ErrorPanel
        title={locale === "vi" ? "Không tải được dữ liệu không khí" : "Air quality unavailable"}
        message={error instanceof Error ? error.message : "Failed to load air quality"}
        retryLabel={locale === "vi" ? "Thử lại" : "Retry"}
        onRetry={() => refetch()}
      />
    );
  }

  if (!aq) return null;

  const us = classifyUsAqi(aq.current.usAqi, locale);
  const eu = classifyEuAqi(aq.current.europeanAqi, locale);

  const pollutants = [
    { key: "PM2.5", val: aq.current.pm2_5, unit: "µg/m³", note: locale === "vi" ? "Bụi mịn ≤ 2.5 µm" : "Fine particles ≤ 2.5 µm" },
    { key: "PM10", val: aq.current.pm10, unit: "µg/m³", note: locale === "vi" ? "Bụi thô ≤ 10 µm" : "Coarse particles ≤ 10 µm" },
    { key: "O₃", val: aq.current.ozone, unit: "µg/m³", note: locale === "vi" ? "Ozone tầng mặt" : "Ground-level ozone" },
    { key: "NO₂", val: aq.current.nitrogenDioxide, unit: "µg/m³", note: locale === "vi" ? "Nitơ dioxit" : "Nitrogen dioxide" },
    { key: "SO₂", val: aq.current.sulphurDioxide, unit: "µg/m³", note: locale === "vi" ? "Lưu huỳnh dioxit" : "Sulphur dioxide" },
    { key: "CO", val: aq.current.carbonMonoxide, unit: "µg/m³", note: locale === "vi" ? "Carbon monoxit" : "Carbon monoxide" },
  ].filter((p) => p.val !== null);

  const tooltipStyle = {
    backgroundColor: "var(--atmos-elevated)",
    borderColor: "var(--atmos-border-strong)",
    borderRadius: "10px",
    color: "var(--atmos-text)",
    fontSize: "12px",
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          {locale === "vi" ? "Chất lượng không khí" : "Air quality"}
        </h1>
        <p className="mt-1 text-sm text-ink-2">
          {currentLocation.name} · Open-Meteo Air Quality ·{" "}
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {extractClockHHMM(aq.current.time)} ({formatAgeLabel(aq.source.ageSeconds, locale)})
          </span>
        </p>
      </div>

      {/* Dual scale gauges — explicitly separated */}
      <div className="grid gap-5 md:grid-cols-2">
        <section className="atmos-panel p-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-ink-muted">US EPA Scale (0–500)</p>
              <h2 className="mt-0.5 text-base font-semibold text-ink">US AQI</h2>
            </div>
            <span
              className="rounded-lg px-2.5 py-1 text-xs font-semibold"
              style={{ color: us.color, backgroundColor: "var(--atmos-surface-2)" }}
            >
              {us.label}
            </span>
          </div>
          <p className="mt-4 text-5xl font-semibold tracking-tight text-ink tabular-nums">
            {aq.current.usAqi !== null ? Math.round(aq.current.usAqi) : "—"}
          </p>
          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, ((aq.current.usAqi ?? 0) / 300) * 100)}%`,
                backgroundColor: us.color,
              }}
            />
          </div>
        </section>

        <section className="atmos-panel p-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-ink-muted">EEA Scale (0–100+)</p>
              <h2 className="mt-0.5 text-base font-semibold text-ink">European AQI</h2>
            </div>
            <span
              className="rounded-lg px-2.5 py-1 text-xs font-semibold"
              style={{ color: eu.color, backgroundColor: "var(--atmos-surface-2)" }}
            >
              {eu.label}
            </span>
          </div>
          <p className="mt-4 text-5xl font-semibold tracking-tight text-ink tabular-nums">
            {aq.current.europeanAqi !== null ? Math.round(aq.current.europeanAqi) : "—"}
          </p>
          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, ((aq.current.europeanAqi ?? 0) / 100) * 100)}%`,
                backgroundColor: eu.color,
              }}
            />
          </div>
        </section>
      </div>

      {/* Pollutant breakdown (raw concentrations in µg/m³) */}
      <section className="atmos-panel p-5">
        <h2 className="text-base font-semibold text-ink">
          {locale === "vi"
            ? "Nồng độ chất ô nhiễm thô (µg/m³)"
            : "Raw pollutant concentrations (µg/m³)"}
        </h2>
        <p className="mt-0.5 mb-4 text-xs text-ink-muted">
          {locale === "vi"
            ? "Khác với chỉ số tổng hợp AQI, các số liệu này là nồng độ khối lượng theo thể tích không khí."
            : "Distinct from composite AQI indices, these values are mass concentrations per cubic meter."}
        </p>

        {pollutants.length === 0 ? (
          <p className="text-sm text-ink-muted">
            {locale === "vi" ? "Không có biến chất ô nhiễm khả dụng." : "No pollutant variables available."}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {pollutants.map((p) => (
              <div key={p.key} className="atmos-panel-subtle p-3.5">
                <p className="text-xs font-semibold text-ink-2">{p.key}</p>
                <p className="mt-2 font-mono text-xl font-semibold text-ink tabular-nums">
                  {p.val!.toFixed(p.val! >= 50 ? 0 : 1)}
                </p>
                <p className="font-mono text-[10px] text-ink-muted">{p.unit}</p>
                <p className="mt-1.5 text-[11px] text-ink-muted">{p.note}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Hourly pollutants & Saved cities comparison */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="atmos-panel p-5 lg:col-span-7">
          <h2 className="text-base font-semibold text-ink">
            {locale === "vi" ? "Diễn biến PM2.5 & PM10 (36 giờ)" : "PM2.5 & PM10 (36 hours)"}
          </h2>
          <div className="mt-4 h-[250px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={hourlyData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="var(--atmos-border)" strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={26} />
                <YAxis tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="pm25" name="PM2.5 (µg/m³)" stroke="var(--atmos-warning)" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="pm10" name="PM10 (µg/m³)" stroke="var(--atmos-accent)" strokeWidth={1.8} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="atmos-panel p-5 lg:col-span-5">
          <h2 className="text-base font-semibold text-ink">
            {locale === "vi" ? "So sánh US AQI các địa điểm đã lưu" : "Saved cities US AQI"}
          </h2>
          <div className="mt-4 h-[250px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cityCompare} layout="vertical" margin={{ top: 6, right: 16, left: 10, bottom: 0 }}>
                <CartesianGrid stroke="var(--atmos-border)" strokeDasharray="3 4" horizontal={false} />
                <XAxis type="number" tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="city" width={94} tick={{ fill: "var(--atmos-text-secondary)", fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="usAqi" name="US AQI" fill="var(--atmos-accent)" radius={[0, 4, 4, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
