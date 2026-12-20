"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  IconArrowRight,
  IconCompass,
  IconDroplets,
  IconPause,
  IconPlay,
  IconReset,
} from "@/components/icons/AtmosIcons";
import { GlassRainOverlay } from "@/components/weather/GlassRainOverlay";
import { AtmosphericHeroScene } from "@/engines/weather-scene/AtmosphericHeroScene";
import type { GlassDropsMode } from "@/engines/weather-scene/glassDrops";
import { resolveAtmosphericParams } from "@/engines/weather-scene/params";
import { getMessages } from "@/config/i18n";
import { getWmoDescriptor } from "@/config/wmo";
import { useActiveGraphicsSpec } from "@/hooks/useGraphicsController";
import { useHeroPrecipitationTruth } from "@/hooks/usePrecipitationTruth";
import { computeSolarContext } from "@/lib/calculations/astronomy";
import { formatTemp } from "@/lib/formatters/weather";
import {
  extractClockHHMM,
  formatAgeLabel,
  formatCoordinates,
  formatTimeInTimezone,
} from "@/lib/time/timezone";
import type { MultiModelComparison } from "@/services/models-provider";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type { HourlyForecast, WeatherSnapshot } from "@/types/weather";
import { cn } from "@/lib/utils";

export function HeroStage({
  weather,
  multiModel,
  previewHour,
  onClearPreview,
}: {
  weather: WeatherSnapshot;
  multiModel?: MultiModelComparison | null;
  previewHour: HourlyForecast | null;
  onClearPreview: () => void;
}) {
  const locale = useAtmosStore((s) => s.locale);
  const units = useAtmosStore((s) => s.units);
  const preferModelMedian = useAtmosStore((s) => s.preferModelMedian);
  const animationMode = useAtmosStore((s) => s.animationMode);
  const lightningEnabled = useAtmosStore((s) => s.lightningEnabled);
  const scenePaused = useAtmosStore((s) => s.scenePaused);
  const setScenePaused = useAtmosStore((s) => s.setScenePaused);
  const glassDropsMode = useAtmosStore((s) => s.glassDropsMode);
  const setGlassDropsMode = useAtmosStore((s) => s.setGlassDropsMode);
  const dynamicWeatherTheme = useAtmosStore((s) => s.dynamicWeatherTheme);

  const graphicsSpec = useActiveGraphicsSpec();
  const truth = useHeroPrecipitationTruth(weather, previewHour);

  const [exploreMode, setExploreMode] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNowClock(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const t = getMessages(locale).hero;

  const medianTemp = multiModel?.currentTempSummary.median ?? null;
  const usingMedian = !previewHour && preferModelMedian && medianTemp !== null;
  const activeTemp = usingMedian
    ? medianTemp
    : previewHour
    ? previewHour.temperature
    : weather.current.temperature;
  const activeFeelsLike = previewHour ? previewHour.feelsLike : weather.current.feelsLike;
  const activeCode = previewHour ? previewHour.weatherCode : weather.current.weatherCode;
  const activeCloud = previewHour ? previewHour.cloudCover : weather.current.cloudCover;
  const activeWind = previewHour ? previewHour.windSpeed : weather.current.windSpeed;
  const activeWindDir = previewHour ? previewHour.windDirection : weather.current.windDirection;
  const activeVis = previewHour ? previewHour.visibility : weather.current.visibility;
  const previewUtcMs = previewHour?.utcMs ?? null;

  const wmo = getWmoDescriptor(activeCode);
  const solar = useMemo(
    () =>
      computeSolarContext(
        previewUtcMs !== null ? new Date(previewUtcMs) : nowClock,
        weather.location.latitude,
        weather.location.longitude
      ),
    [previewUtcMs, nowClock, weather.location.latitude, weather.location.longitude]
  );

  const sceneParams = useMemo(
    () =>
      resolveAtmosphericParams({
        weatherCode: activeCode,
        dayPhase: solar.dayPhase,
        solarAltitudeDeg: solar.altitudeDeg,
        solarAzimuthDeg: solar.azimuthDeg,
        cloudCover: activeCloud,
        cloudCoverLow: previewHour?.cloudCoverLow,
        cloudCoverMid: previewHour?.cloudCoverMid,
        cloudCoverHigh: previewHour?.cloudCoverHigh,
        windSpeedKmh: activeWind,
        windDirectionDeg: activeWindDir,
        visibilityM: activeVis,
        moonPhase: solar.moonPhase,
        moonFraction: solar.moonFraction,
        truth,
      }),
    [
      activeCode,
      solar,
      activeCloud,
      previewHour,
      activeWind,
      activeWindDir,
      activeVis,
      truth,
    ]
  );

  useEffect(() => {
    const root = document.documentElement;
    if (!dynamicWeatherTheme) {
      root.removeAttribute("data-weather-tint");
      return;
    }
    const tint =
      solar.dayPhase === "sunset" || solar.dayPhase === "dawn"
        ? "sunset"
        : sceneParams.state;
    root.setAttribute("data-weather-tint", tint);
  }, [dynamicWeatherTheme, solar.dayPhase, sceneParams.state]);

  const today = weather.daily[0];
  const localClockStr = previewHour
    ? extractClockHHMM(previewHour.time)
    : formatTimeInTimezone(nowClock, weather.location.timezone, locale);

  const cacheLabel =
    weather.source.cacheStatus === "live"
      ? t.cacheLive
      : weather.source.cacheStatus === "cache"
      ? t.cacheHit
      : t.cacheStale;

  const cycleGlassDrops = () => {
    const order: GlassDropsMode[] = ["auto", "on", "off"];
    const next = order[(order.indexOf(glassDropsMode) + 1) % order.length] ?? "auto";
    setGlassDropsMode(next);
  };

  const isFallback2D = !graphicsSpec.useWebGL || animationMode === "off" || webglLost;

  return (
    <section
      aria-label={weather.location.name}
      data-precipitation-category={truth.category}
      data-evidence-tier={truth.evidenceTier}
      data-evidence-freshness={truth.freshness}
      data-graphics-profile={graphicsSpec.profile}
      className="relative isolate min-h-[340px] overflow-hidden rounded-2xl border border-white/15 bg-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_18px_45px_rgba(0,0,0,0.28)] sm:min-h-[390px] lg:min-h-[420px]"
    >
      {/* Live 3D Atmospheric Scene (MAX AUTO graphics) */}
      <div className="absolute inset-0 z-0">
        <AtmosphericHeroScene
          params={sceneParams}
          animationMode={animationMode}
          lightningEnabled={lightningEnabled}
          exploreMode={exploreMode}
          paused={scenePaused}
          onWebglFallback={setWebglLost}
        />
      </div>

      {/* Directional readability scrim preserving 3D depth on right */}
      <div
        className="pointer-events-none absolute inset-0 z-[5]"
        style={{
          background:
            "linear-gradient(100deg, rgba(6,12,23,0.78) 0%, rgba(6,12,23,0.44) 48%, rgba(6,12,23,0.18) 100%)",
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-28"
        style={{
          background:
            "linear-gradient(180deg, rgba(6,12,23,0) 0%, rgba(6,12,23,0.58) 100%)",
        }}
        aria-hidden="true"
      />

      {/* Foreground glass condensation overlay driven by verified rainVisual */}
      <GlassRainOverlay
        mode={glassDropsMode}
        rainIntensity={sceneParams.rainIntensity}
        animationMode={animationMode}
        paused={scenePaused}
      />

      {/* Foreground atmospheric telemetry */}
      <div className="relative z-20 flex min-h-[340px] flex-col justify-between p-5 text-[#EEF4FB] sm:min-h-[390px] sm:p-7 lg:min-h-[420px] lg:p-9">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {weather.location.name}
              </h1>
              {weather.location.admin1 || weather.location.country ? (
                <span className="text-sm text-[#B7CAE0]">
                  {[weather.location.admin1, weather.location.country]
                    .filter(
                      (part, i, arr) =>
                        Boolean(part) &&
                        part !== weather.location.name &&
                        arr.indexOf(part) === i
                    )
                    .join(", ")}
                </span>
              ) : null}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs text-[#B7CAE0] tabular-nums">
              <span>
                {formatCoordinates(
                  weather.location.latitude,
                  weather.location.longitude
                )}
              </span>
              {weather.location.elevation !== null ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{Math.round(weather.location.elevation)} m</span>
                </>
              ) : null}
              <span aria-hidden="true">·</span>
              <span>
                {t.localTime} {localClockStr} ({weather.location.timezoneAbbreviation})
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Explicit source & interval provenance badge */}
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] backdrop-blur-md",
                truth.isForecastPreview
                  ? "border-accent/55 bg-accent/20 text-white"
                  : truth.freshness === "stale"
                  ? "border-amber-300/45 bg-amber-400/20 text-amber-100"
                  : "border-white/18 bg-black/32 text-[#CFE0F4]"
              )}
              title={weather.source.temporalResolutionNote}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  truth.isForecastPreview
                    ? "bg-accent"
                    : truth.freshness === "stale"
                    ? "bg-amber-300"
                    : truth.isRainingVisually
                    ? "bg-sky-300"
                    : "bg-emerald-300"
                )}
                aria-hidden="true"
              />
              <span>{truth.provenanceLabel[locale]}</span>
            </span>

            {previewHour ? (
              <button
                type="button"
                onClick={onClearPreview}
                className="inline-flex items-center gap-2 rounded-full border border-white/22 bg-black/40 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/60"
              >
                <span>
                  {t.previewingHour} {extractClockHHMM(previewHour.time)}
                </span>
                <IconReset className="h-3.5 w-3.5" />
                <span>{t.backToNow}</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Display temperature centerpiece */}
        <div className="my-4 max-w-xl">
          <div className="flex items-end gap-4 sm:gap-6">
            <span
              className="font-semibold leading-none tracking-[-0.045em] tabular-nums"
              style={{ fontSize: "clamp(4.1rem, 9vw, 6.8rem)" }}
            >
              {formatTemp(activeTemp, units.temp, { showUnit: false })}
            </span>
            <div className="pb-2 sm:pb-3">
              <p className="text-lg font-medium text-white sm:text-xl">
                {wmo.label[locale]}
              </p>
              <p className="mt-0.5 text-sm text-[#C7D7EA] tabular-nums">
                {t.feelsLike} {formatTemp(activeFeelsLike, units.temp)}
                {today ? (
                  <>
                    {" · "}
                    {t.high} {formatTemp(today.tempMax, units.temp)} / {t.low}{" "}
                    {formatTemp(today.tempMin, units.temp)}
                  </>
                ) : null}
              </p>
              {!previewHour &&
              multiModel?.currentTempSummary.median !== null &&
              multiModel?.currentTempSummary.median !== undefined ? (
                <p className="mt-1 font-mono text-[11px] text-[#B7CAE0] tabular-nums">
                  {usingMedian
                    ? locale === "vi"
                      ? `Trung vị ${multiModel.currentTempSummary.count} mô hình (${formatTemp(multiModel.currentTempSummary.min, units.temp)}–${formatTemp(multiModel.currentTempSummary.max, units.temp)}) · ECMWF ${formatTemp(weather.current.temperature, units.temp)}`
                      : `${multiModel.currentTempSummary.count}-model median (${formatTemp(multiModel.currentTempSummary.min, units.temp)}–${formatTemp(multiModel.currentTempSummary.max, units.temp)}) · ECMWF ${formatTemp(weather.current.temperature, units.temp)}`
                    : locale === "vi"
                    ? `Trung vị ${multiModel.currentTempSummary.count} mô hình: ${formatTemp(multiModel.currentTempSummary.median, units.temp)} (${formatTemp(multiModel.currentTempSummary.min, units.temp)}–${formatTemp(multiModel.currentTempSummary.max, units.temp)})`
                    : `${multiModel.currentTempSummary.count}-model median: ${formatTemp(multiModel.currentTempSummary.median, units.temp)} (${formatTemp(multiModel.currentTempSummary.min, units.temp)}–${formatTemp(multiModel.currentTempSummary.max, units.temp)})`}
                </p>
              ) : null}
            </div>
          </div>
          {webglLost ? (
            <p className="mt-3 text-xs text-amber-200">{t.webglLost}</p>
          ) : null}
        </div>

        {/* Bottom bar: primary CTA + source freshness + compact 3D scene controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/forecast"
              className="inline-flex items-center gap-2 rounded-xl bg-white/92 px-4 py-2 text-xs font-semibold text-[#0B1726] transition-colors hover:bg-white"
            >
              <span>{t.viewForecast}</span>
              <IconArrowRight className="h-3.5 w-3.5" />
            </Link>
            <div className="hidden font-mono text-[11px] text-[#B7CAE0] sm:block tabular-nums">
              {cacheLabel} · {formatAgeLabel(weather.source.ageSeconds, locale)} ·{" "}
              {weather.source.modelName}
              {truth.estimatedRateMmH !== null && truth.isRainingVisually
                ? ` · ~${truth.estimatedRateMmH} mm/h`
                : ""}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={cycleGlassDrops}
              aria-label={
                locale === "vi"
                  ? `Hiệu ứng giọt nước trên kính: ${glassDropsMode}`
                  : `Glass droplets: ${glassDropsMode}`
              }
              title={
                locale === "vi"
                  ? `Giọt nước kính (${glassDropsMode === "auto" ? "Tự động theo mưa" : glassDropsMode === "on" ? "Đang bật" : "Đã tắt"})`
                  : `Glass droplets (${glassDropsMode})`
              }
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium backdrop-blur-md transition-colors",
                glassDropsMode === "on"
                  ? "border-sky-300/55 bg-sky-400/22 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]"
                  : glassDropsMode === "off"
                  ? "border-white/15 bg-black/28 text-[#9DB2CA] hover:bg-black/45"
                  : "border-white/20 bg-white/10 text-[#EEF4FB] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] hover:bg-white/18"
              )}
            >
              <IconDroplets className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {glassDropsMode === "auto"
                  ? locale === "vi"
                    ? "Kính: Tự động"
                    : "Glass: Auto"
                  : glassDropsMode === "on"
                  ? locale === "vi"
                    ? "Kính: Bật"
                    : "Glass: On"
                  : locale === "vi"
                  ? "Kính: Tắt"
                  : "Glass: Off"}
              </span>
            </button>

            {isFallback2D ? (
              <span className="inline-flex h-8 items-center rounded-lg border border-white/18 bg-black/35 px-2.5 font-mono text-[11px] text-[#E0EBF8]">
                {t.fallback2d}
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setExploreMode((v) => !v)}
                  aria-pressed={exploreMode}
                  title={exploreMode ? t.exitExplore3d : t.explore3d}
                  aria-label={exploreMode ? t.exitExplore3d : t.explore3d}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium backdrop-blur-sm transition-colors",
                    exploreMode
                      ? "border-accent bg-accent/25 text-white"
                      : "border-white/18 bg-black/30 text-[#E0EBF8] hover:bg-black/48"
                  )}
                >
                  <IconCompass className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {exploreMode ? t.exitExplore3d : t.explore3d}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setScenePaused(!scenePaused)}
                  aria-label={scenePaused ? t.resumeScene : t.pauseScene}
                  title={scenePaused ? t.resumeScene : t.pauseScene}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/18 bg-black/30 text-[#E0EBF8] backdrop-blur-sm transition-colors hover:bg-black/48"
                >
                  {scenePaused ? (
                    <IconPlay className="h-3.5 w-3.5" />
                  ) : (
                    <IconPause className="h-3.5 w-3.5" />
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
