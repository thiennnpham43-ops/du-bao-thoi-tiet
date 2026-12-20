"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { GlassRainOverlay } from "@/components/weather/GlassRainOverlay";
import { WeatherIcon } from "@/components/ui/WeatherIcon";
import {
  evaluateCurrentPrecipitationTruth,
  type PrecipitationTruthDecision,
} from "@/engines/precipitation-truth";
import { AtmosphericHeroScene } from "@/engines/weather-scene/AtmosphericHeroScene";
import { resolveAtmosphericParams } from "@/engines/weather-scene/params";
import { useGraphicsDiagnostics } from "@/hooks/useGraphicsController";
import type { CurrentPrecipitationEvidence, DayPhase } from "@/types/weather";
import { cn } from "@/lib/utils";

type SceneFixture = {
  id: string;
  title: string;
  subtitle: string;
  dayPhase: DayPhase;
  solarAltitudeDeg: number;
  solarAzimuthDeg: number;
  tempC: number;
  cloudCover: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  visibilityM: number;
  evidence: CurrentPrecipitationEvidence;
};

const MAU_A_GRID = { latitude: 21.898, longitude: 104.707, elevation: 53 };

function makeFixtureEvidence(
  patch: Partial<CurrentPrecipitationEvidence> & {
    validTime: string;
    weatherCode: number;
    source: string;
    fetchedAt: string;
    semantic: CurrentPrecipitationEvidence["semantic"];
  }
): CurrentPrecipitationEvidence {
  return {
    validUtcMs: Date.parse(patch.fetchedAt),
    intervalSeconds: 900,
    precipitationMm: 0,
    rainMm: 0,
    showersMm: 0,
    snowfallCm: 0,
    freshness: "fresh",
    temporalResolutionNote: "15-min interpolated NWP step (QA fixture)",
    gridCell: MAU_A_GRID,
    ...patch,
  };
}

const FIXTURES: SceneFixture[] = [
  {
    id: "dry-day",
    title: "Dry Daytime",
    subtitle: "Mậu A · Nắng nhẹ, trời quang, 0.0 mm/15 phút",
    dayPhase: "noon",
    solarAltitudeDeg: 52,
    solarAzimuthDeg: 180,
    tempC: 24.5,
    cloudCover: 18,
    windSpeedKmh: 7,
    windDirectionDeg: 115,
    visibilityM: 18000,
    evidence: makeFixtureEvidence({
      validTime: "2026-12-20T12:00",
      weatherCode: 1,
      source: "fixture:mau-a-dry-day",
      fetchedAt: "2026-12-20T05:00:00.000Z",
      semantic: "model-derived-current",
    }),
  },
  {
    id: "dry-night",
    title: "Dry Night",
    subtitle: "Mậu A · Đêm quang, sao & trăng, 0.0 mm/15 phút",
    dayPhase: "night",
    solarAltitudeDeg: -38,
    solarAzimuthDeg: 20,
    tempC: 14.2,
    cloudCover: 14,
    windSpeedKmh: 4,
    windDirectionDeg: 90,
    visibilityM: 16000,
    evidence: makeFixtureEvidence({
      validTime: "2026-12-20T22:00",
      weatherCode: 0,
      source: "fixture:mau-a-dry-night",
      fetchedAt: "2026-12-20T15:00:00.000Z",
      semantic: "model-derived-current",
    }),
  },
  {
    id: "light-rain",
    title: "Light Rain",
    subtitle: "Mậu A · Mưa nhẹ ~1.6 mm/h (0.4 mm / 15 phút), gió 12 km/h",
    dayPhase: "afternoon",
    solarAltitudeDeg: 28,
    solarAzimuthDeg: 230,
    tempC: 19.4,
    cloudCover: 86,
    windSpeedKmh: 12,
    windDirectionDeg: 135,
    visibilityM: 8200,
    evidence: makeFixtureEvidence({
      validTime: "2026-12-20T15:00",
      precipitationMm: 0.4,
      rainMm: 0.4,
      weatherCode: 61,
      source: "fixture:mau-a-light-rain",
      fetchedAt: "2026-12-20T08:00:00.000Z",
      semantic: "backward-looking-accumulation",
    }),
  },
  {
    id: "heavy-rain",
    title: "Heavy Rain",
    subtitle: "Mậu A · Mưa lớn ~11.2 mm/h (2.8 mm / 15 phút), mây dày sẫm",
    dayPhase: "afternoon",
    solarAltitudeDeg: 22,
    solarAzimuthDeg: 245,
    tempC: 17.8,
    cloudCover: 98,
    windSpeedKmh: 22,
    windDirectionDeg: 160,
    visibilityM: 3200,
    evidence: makeFixtureEvidence({
      validTime: "2026-12-20T15:30",
      precipitationMm: 2.8,
      rainMm: 2.2,
      showersMm: 0.6,
      weatherCode: 65,
      source: "fixture:mau-a-heavy-rain",
      fetchedAt: "2026-12-20T08:30:00.000Z",
      semantic: "backward-looking-accumulation",
    }),
  },
  {
    id: "windy-rain",
    title: "Rain + Strong Wind",
    subtitle: "Mậu A · Mưa rào kèm gió mạnh 52 km/h (vệt mưa nghiêng rõ)",
    dayPhase: "afternoon",
    solarAltitudeDeg: 18,
    solarAzimuthDeg: 255,
    tempC: 17.1,
    cloudCover: 96,
    windSpeedKmh: 52,
    windDirectionDeg: 220,
    visibilityM: 2800,
    evidence: makeFixtureEvidence({
      validTime: "2026-12-20T16:00",
      precipitationMm: 2.4,
      rainMm: 1.4,
      showersMm: 1.0,
      weatherCode: 81,
      source: "fixture:mau-a-windy-rain",
      fetchedAt: "2026-12-20T09:00:00.000Z",
      semantic: "backward-looking-accumulation",
    }),
  },
  {
    id: "clearing",
    title: "Clearing After Rain",
    subtitle: "Mậu A · Tạnh mưa (0.00 mm / 15 phút), mây mỏng dần, nắng hé",
    dayPhase: "sunset",
    solarAltitudeDeg: 8,
    solarAzimuthDeg: 266,
    tempC: 20.1,
    cloudCover: 48,
    windSpeedKmh: 9,
    windDirectionDeg: 105,
    visibilityM: 12000,
    evidence: makeFixtureEvidence({
      validTime: "2026-12-20T17:00",
      weatherCode: 2,
      source: "fixture:mau-a-clearing",
      fetchedAt: "2026-12-20T10:00:00.000Z",
      semantic: "model-derived-current",
    }),
  },
  {
    id: "snow",
    title: "Snow",
    subtitle: "Mậu A / Cao độ lạnh · Tuyết rơi 1.2 cm/15 phút",
    dayPhase: "morning",
    solarAltitudeDeg: 24,
    solarAzimuthDeg: 125,
    tempC: -1.4,
    cloudCover: 88,
    windSpeedKmh: 15,
    windDirectionDeg: 35,
    visibilityM: 4500,
    evidence: makeFixtureEvidence({
      validTime: "2026-12-20T09:00",
      snowfallCm: 1.2,
      weatherCode: 73,
      source: "fixture:snow",
      fetchedAt: "2026-12-20T02:00:00.000Z",
      semantic: "backward-looking-accumulation",
    }),
  },
  {
    id: "fog",
    title: "Valley Fog",
    subtitle: "Mậu A · Sương mù thung lũng sông Hồng sáng sớm, tầm nhìn 900 m",
    dayPhase: "dawn",
    solarAltitudeDeg: 3,
    solarAzimuthDeg: 108,
    tempC: 11.8,
    cloudCover: 92,
    windSpeedKmh: 3,
    windDirectionDeg: 75,
    visibilityM: 900,
    evidence: makeFixtureEvidence({
      validTime: "2026-12-20T06:15",
      weatherCode: 45,
      source: "fixture:mau-a-fog",
      fetchedAt: "2026-12-19T23:15:00.000Z",
      semantic: "model-derived-current",
    }),
  },
  {
    id: "thunderstorm",
    title: "Thunderstorm",
    subtitle: "Mậu A · Mưa giông mạnh ~16.0 mm/h + tia chớp có kiểm soát",
    dayPhase: "dusk",
    solarAltitudeDeg: -2,
    solarAzimuthDeg: 272,
    tempC: 21.0,
    cloudCover: 100,
    windSpeedKmh: 44,
    windDirectionDeg: 200,
    visibilityM: 2200,
    evidence: makeFixtureEvidence({
      validTime: "2026-12-20T17:45",
      precipitationMm: 4.0,
      rainMm: 1.5,
      showersMm: 2.5,
      weatherCode: 95,
      source: "fixture:mau-a-thunderstorm",
      fetchedAt: "2026-12-20T10:45:00.000Z",
      semantic: "backward-looking-accumulation",
    }),
  },
];

function SceneHarnessInner() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("scene") ?? "heavy-rain";
  const [activeId, setActiveId] = useState<string>(
    FIXTURES.some((f) => f.id === initialId) ? initialId : "heavy-rain"
  );
  const diag = useGraphicsDiagnostics();

  const fixture = FIXTURES.find((f) => f.id === activeId) ?? FIXTURES[0]!;

  const truth: PrecipitationTruthDecision = useMemo(
    () =>
      evaluateCurrentPrecipitationTruth({
        evidence: fixture.evidence,
        windSpeedKmh: fixture.windSpeedKmh,
      }),
    [fixture]
  );

  const params = useMemo(
    () =>
      resolveAtmosphericParams({
        weatherCode: fixture.evidence.weatherCode,
        dayPhase: fixture.dayPhase,
        solarAltitudeDeg: fixture.solarAltitudeDeg,
        solarAzimuthDeg: fixture.solarAzimuthDeg,
        cloudCover: fixture.cloudCover,
        windSpeedKmh: fixture.windSpeedKmh,
        windDirectionDeg: fixture.windDirectionDeg,
        visibilityM: fixture.visibilityM,
        moonPhase: 0.42,
        moonFraction: 0.86,
        truth,
      }),
    [fixture, truth]
  );

  return (
    <div className="space-y-5 pb-10" data-testid="scene-qa-harness">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-accent">
            ATMOS Private Visual QA Harness · Mậu A (21.8771°N, 104.6903°E)
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            3D Atmospheric Scene Calibration &amp; Acceptance
          </h1>
        </div>
        <span className="rounded-full border border-accent/35 bg-accent-soft px-3 py-1 font-mono text-xs text-accent">
          MAX AUTO · {diag.currentProfile} ·{" "}
          {diag.avgFps !== null ? `${diag.avgFps} FPS` : "Probing"}
        </span>
      </div>

      {/* Fixture selector pills */}
      <div className="flex flex-wrap gap-1.5">
        {FIXTURES.map((f) => (
          <button
            key={f.id}
            type="button"
            data-scene-btn={f.id}
            onClick={() => setActiveId(f.id)}
            className={cn(
              "rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors",
              f.id === fixture.id
                ? "border-accent bg-accent-soft text-accent"
                : "border-line bg-surface-2/50 text-ink-2 hover:text-ink"
            )}
          >
            {f.title}
          </button>
        ))}
      </div>

      {/* Hero Stage preview with identical readability & layout contract */}
      <section
        data-active-scene={fixture.id}
        data-truth-category={truth.category}
        className="relative isolate min-h-[420px] overflow-hidden rounded-2xl border border-white/15 bg-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_18px_45px_rgba(0,0,0,0.3)]"
      >
        <div className="absolute inset-0 z-0">
          <AtmosphericHeroScene
            params={params}
            animationMode="full"
            lightningEnabled
            exploreMode={false}
            paused={false}
          />
        </div>

        <div
          className="pointer-events-none absolute inset-0 z-[5]"
          style={{
            background:
              "linear-gradient(100deg, rgba(6,12,23,0.72) 0%, rgba(6,12,23,0.36) 46%, rgba(6,12,23,0.12) 100%)",
          }}
        />

        <GlassRainOverlay
          mode="auto"
          rainIntensity={params.rainIntensity}
          animationMode="full"
          paused={false}
        />

        <div className="relative z-20 flex min-h-[420px] flex-col justify-between p-8 text-[#EEF4FB]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight">Mậu A</h2>
              <p className="mt-0.5 text-sm text-[#C4D7EC]">{fixture.subtitle}</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/38 px-3 py-1 font-mono text-[11px]">
              <WeatherIcon
                code={fixture.evidence.weatherCode}
                isDay={fixture.dayPhase !== "night" && fixture.dayPhase !== "dusk"}
                className="h-4 w-4"
              />
              <span>
                {fixture.title} · {truth.category}
              </span>
            </span>
          </div>

          <div className="my-4">
            <span
              className="font-semibold leading-none tracking-[-0.045em] tabular-nums"
              style={{ fontSize: "clamp(4rem, 8vw, 6.2rem)" }}
            >
              {fixture.tempC.toFixed(1)}°
            </span>
            <p className="mt-2 font-mono text-xs text-[#C7D7EA]">
              {truth.provenanceLabel.vi} · Gió {fixture.windSpeedKmh} km/h · Tầm nhìn{" "}
              {(fixture.visibilityM / 1000).toFixed(1)} km
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/15 bg-black/35 p-3 font-mono text-[11px] backdrop-blur-md sm:grid-cols-5">
            <div>
              <span className="block text-[10px] text-[#9EB6D2]">Intensity / Density</span>
              <span>
                {truth.rainVisual.intensity.toFixed(2)} / {truth.rainVisual.density.toFixed(2)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#9EB6D2]">Fall Vel / Wind Infl</span>
              <span>
                {truth.rainVisual.fallVelocity.toFixed(1)} / {truth.rainVisual.windInfluence.toFixed(2)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#9EB6D2]">Streak / Near / Far</span>
              <span>
                {truth.rainVisual.streakLength.toFixed(2)} /{" "}
                {truth.rainVisual.nearLayerOpacity.toFixed(2)} /{" "}
                {truth.rainVisual.farLayerOpacity.toFixed(2)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#9EB6D2]">Cloud Dark / Contrast</span>
              <span>
                {truth.rainVisual.cloudDarkening.toFixed(2)} /{" "}
                {truth.rainVisual.atmosphericContrast.toFixed(2)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#9EB6D2]">Rate / Snow / Flash</span>
              <span>
                {truth.estimatedRateMmH ?? 0} mm/h · {truth.snowIntensity.toFixed(2)} ·{" "}
                {truth.hasLightning ? "YES" : "NO"}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function PrivateScenesQAPage() {
  return (
    <Suspense fallback={<div className="h-[420px] rounded-2xl bg-surface-2/60" />}>
      <SceneHarnessInner />
    </Suspense>
  );
}
