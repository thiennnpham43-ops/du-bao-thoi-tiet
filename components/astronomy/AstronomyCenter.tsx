"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import SunCalc from "suncalc";
import {
  IconMoon,
  IconSunrise,
  IconSunset,
} from "@/components/icons/AtmosIcons";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { getGraphicsController } from "@/engines/graphics/controller";
import { useHasHydrated } from "@/hooks/useEnvironment";
import { useActiveGraphicsSpec } from "@/hooks/useGraphicsController";
import {
  computeAstronomySchedule,
  computeSolarContext,
  estimateSkyVisibility,
  getMoonPhaseLabel,
} from "@/lib/calculations/astronomy";
import { formatTimeInTimezone } from "@/lib/time/timezone";
import { useWeatherQuery } from "@/hooks/useWeatherData";
import { useAtmosStore } from "@/stores/useAtmosStore";

const DynamicNightSky = dynamic(
  () => import("@/components/astronomy/NightSkyCanvas").then((m) => m.NightSkyCanvas),
  { ssr: false }
);

export function AstronomyCenter() {
  const locale = useAtmosStore((s) => s.locale);
  const currentLocation = useAtmosStore((s) => s.currentLocation);
  const scenePaused = useAtmosStore((s) => s.scenePaused);
  const graphicsSpec = useActiveGraphicsSpec();
  const hydrated = useHasHydrated();
  const webglOk = hydrated && graphicsSpec.useWebGL;

  useEffect(() => {
    if (!webglOk) return;
    return getGraphicsController().registerScene("astronomy-night-sky");
  }, [webglOk]);

  const { data: weather } = useWeatherQuery(currentLocation, 2);
  const tz = weather?.location.timezone ?? currentLocation.timezone;
  const lat = weather?.location.latitude ?? currentLocation.latitude;
  const lon = weather?.location.longitude ?? currentLocation.longitude;

  const now = useMemo(() => (hydrated ? new Date() : null), [hydrated]);
  const solar = useMemo(
    () => (now ? computeSolarContext(now, lat, lon) : null),
    [now, lat, lon]
  );
  const schedule = useMemo(
    () => (now ? computeAstronomySchedule(now, lat, lon) : null),
    [now, lat, lon]
  );

  const currentCloudCover = weather?.current.cloudCover ?? null;
  const currentVisibility = weather?.current.visibility ?? null;
  const skyEst = useMemo(
    () =>
      solar
        ? estimateSkyVisibility({
            cloudCover: currentCloudCover,
            moonFraction: solar.moonFraction,
            visibilityM: currentVisibility,
          })
        : { score: null, rating: "unavailable" as const },
    [currentCloudCover, currentVisibility, solar]
  );

  // Sample exact solar altitude across 24h in 30-min steps centered on location's day
  const sunPathSeries = useMemo(() => {
    if (!now) return [];
    const startUtc = new Date(now.getTime() - 12 * 3600_000);
    const pts: Array<{ label: string; altitude: number }> = [];
    for (let i = 0; i <= 48; i++) {
      const sample = new Date(startUtc.getTime() + i * 30 * 60_000);
      const pos = SunCalc.getPosition(sample, lat, lon);
      pts.push({
        label: formatTimeInTimezone(sample, tz, locale),
        altitude: Number(((pos.altitude * 180) / Math.PI).toFixed(1)),
      });
    }
    return pts;
  }, [now, lat, lon, tz, locale]);

  const fmt = (d: Date | null | undefined) =>
    d ? formatTimeInTimezone(d, tz, locale) : "—";

  const ratingLabel: Record<typeof skyEst.rating, string> = {
    excellent: locale === "vi" ? "Rất thuận lợi (ước tính)" : "Excellent (estimate)",
    good: locale === "vi" ? "Khá thuận lợi (ước tính)" : "Good (estimate)",
    moderate: locale === "vi" ? "Trung bình (ước tính)" : "Moderate (estimate)",
    poor: locale === "vi" ? "Hạn chế (ước tính)" : "Limited (estimate)",
    unavailable: locale === "vi" ? "Thiếu dữ liệu mây" : "Cloud data unavailable",
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          {locale === "vi" ? "Trung tâm thiên văn" : "Astronomy center"}
        </h1>
        <p className="mt-1 text-sm text-ink-2">
          {currentLocation.name} ·{" "}
          <span className="font-mono text-xs text-ink-muted">
            SunCalc ({tz})
          </span>
        </p>
      </div>

      {/* 3D Night Sky & Moon Phase + Sky Estimate */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="relative h-[300px] overflow-hidden rounded-2xl border border-line bg-[#040812] lg:col-span-5">
          {webglOk && solar ? (
            <ErrorBoundary fallback={<div className="h-full w-full bg-[#040812]" />}>
              <DynamicNightSky
                moonPhase={solar.moonPhase}
                starVisibility={1 - (weather?.current.cloudCover ?? 40) / 120}
                paused={scenePaused}
              />
            </ErrorBoundary>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-ink-muted">
              <IconMoon className="mr-2 h-5 w-5 text-accent" />
              {solar ? getMoonPhaseLabel(solar.moonPhase, locale) : "—"}
            </div>
          )}
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl border border-white/15 bg-black/50 px-3.5 py-2 text-xs text-white backdrop-blur-sm">
            <span className="font-medium">
              {solar ? getMoonPhaseLabel(solar.moonPhase, locale) : "—"}
            </span>
            <span className="font-mono tabular-nums">
              {solar ? `${Math.round(solar.moonFraction * 100)}%` : "—"}{" "}
              {locale === "vi" ? "chiếu sáng" : "lit"}
            </span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          <div className="atmos-panel p-5">
            <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <IconSunrise className="h-3.5 w-3.5 text-temp" />
              {locale === "vi" ? "Chu kỳ Mặt Trời" : "Solar cycle"}
            </p>
            <div className="mt-4 space-y-2.5 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-ink-2">{locale === "vi" ? "Mặt Trời mọc" : "Sunrise"}</span>
                <span className="font-mono font-medium text-ink">{fmt(schedule?.sunrise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-2">{locale === "vi" ? "Chính ngọ" : "Solar noon"}</span>
                <span className="font-mono font-medium text-ink">{fmt(schedule?.solarNoon)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-2">{locale === "vi" ? "Mặt Trời lặn" : "Sunset"}</span>
                <span className="font-mono font-medium text-ink">{fmt(schedule?.sunset)}</span>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-xs">
                <span className="text-ink-muted">{locale === "vi" ? "Độ cao hiện tại" : "Current altitude"}</span>
                <span className="font-mono text-ink">
                  {solar ? `${solar.altitudeDeg.toFixed(1)}°` : "—"}
                </span>
              </div>
            </div>
          </div>

          <div className="atmos-panel p-5">
            <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <IconSunset className="h-3.5 w-3.5 text-accent" />
              {locale === "vi" ? "Mặt Trăng & ước tính bầu trời" : "Lunar & viewing estimate"}
            </p>
            <div className="mt-4 space-y-2.5 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-ink-2">{locale === "vi" ? "Trăng mọc" : "Moonrise"}</span>
                <span className="font-mono font-medium text-ink">{fmt(schedule?.moonrise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-2">{locale === "vi" ? "Trăng lặn" : "Moonset"}</span>
                <span className="font-mono font-medium text-ink">{fmt(schedule?.moonset)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-2">{locale === "vi" ? "Độ phủ mây" : "Cloud cover"}</span>
                <span className="font-mono font-medium text-ink">
                  {weather?.current.cloudCover != null ? `${weather.current.cloudCover}%` : "—"}
                </span>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-xs">
                <span className="text-ink-muted">{locale === "vi" ? "Quan sát đêm" : "Sky viewing"}</span>
                <span className="font-medium text-accent">
                  {skyEst.score !== null ? `${skyEst.score}/100 · ` : ""}
                  {ratingLabel[skyEst.rating]}
                </span>
              </div>
            </div>
          </div>

          <div className="atmos-panel p-5 sm:col-span-2">
            <h2 className="text-sm font-semibold text-ink">
              {locale === "vi" ? "Các giai đoạn chạng vạng" : "Twilight periods"}
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3 tabular-nums">
              <div className="atmos-panel-subtle p-3">
                <p className="font-medium text-ink">
                  {locale === "vi" ? "Dân dụng (Civil)" : "Civil twilight"}
                </p>
                <p className="mt-1 font-mono text-ink-2">
                  {fmt(schedule?.civilDawn)} / {fmt(schedule?.civilDusk)}
                </p>
              </div>
              <div className="atmos-panel-subtle p-3">
                <p className="font-medium text-ink">
                  {locale === "vi" ? "Hàng hải (Nautical)" : "Nautical twilight"}
                </p>
                <p className="mt-1 font-mono text-ink-2">
                  {fmt(schedule?.nauticalDawn)} / {fmt(schedule?.nauticalDusk)}
                </p>
              </div>
              <div className="atmos-panel-subtle p-3">
                <p className="font-medium text-ink">
                  {locale === "vi" ? "Thiên văn (Astronomical)" : "Astronomical twilight"}
                </p>
                <p className="mt-1 font-mono text-ink-2">
                  {fmt(schedule?.astroDawn)} / {fmt(schedule?.astroDusk)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sun path curve across 24 hours */}
      <section className="atmos-panel p-5">
        <h2 className="text-base font-semibold text-ink">
          {locale === "vi"
            ? "Đường đi góc cao Mặt Trời (24 giờ)"
            : "Solar elevation path (24h)"}
        </h2>
        <p className="mt-0.5 mb-4 text-xs text-ink-muted">
          {locale === "vi"
            ? "Đường ngang 0° là đường chân trời. Ước tính điều kiện quan sát dựa trên mây mô hình, không đảm bảo nhìn thấy thiên thể."
            : "0° marks the horizon. Viewing estimates rely on modeled clouds and never guarantee visibility."}
        </p>
        <div className="h-[250px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sunPathSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid stroke="var(--atmos-border)" strokeDasharray="3 4" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={34} />
              <YAxis unit="°" tick={{ fill: "var(--atmos-text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
              <ReferenceLine y={0} stroke="var(--atmos-border-strong)" strokeDasharray="4 4" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--atmos-elevated)",
                  borderColor: "var(--atmos-border-strong)",
                  borderRadius: "10px",
                  color: "var(--atmos-text)",
                  fontSize: "12px",
                }}
              />
              <Area
                type="monotone"
                dataKey="altitude"
                name={locale === "vi" ? "Góc cao (°)" : "Altitude (°)"}
                stroke="var(--atmos-temp)"
                fill="var(--atmos-temp)"
                fillOpacity={0.18}
                strokeWidth={2}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
