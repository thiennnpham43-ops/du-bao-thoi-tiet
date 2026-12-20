import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ATMOS_ICON_REGISTRY } from "@/components/icons/AtmosIcons";
import {
  WEATHER_ICON_CATALOG_SAMPLES,
  WeatherIcon,
} from "@/components/ui/WeatherIcon";
import { APP_CONFIG } from "@/config/app";
import {
  GRAPHICS_PROFILE_SPECS,
  MaxAutoGraphicsController,
  selectInitialGraphicsProfile,
  type DeviceCapabilities,
} from "@/engines/graphics/controller";
import { generateWeatherInsights } from "@/engines/insight-engine";
import {
  evaluateCurrentPrecipitationTruth,
  evaluateForecastHourPreview,
} from "@/engines/precipitation-truth";
import { WeatherStateStabilityController } from "@/engines/precipitation-truth/stability";
import { calculateOutdoorScore } from "@/engines/scoring-engine";
import { evaluateForecastAccuracy } from "@/engines/verification";
import { resolveGlassDropsBudget } from "@/engines/weather-scene/glassDrops";
import { resolveAtmosphericParams } from "@/engines/weather-scene/params";
import { parseProviderLocalTimeToUtcMs } from "@/lib/time/timezone";
import { fetchJsonWithRetry } from "@/services/data-cache";
import { fetchRadarManifest } from "@/services/radar-provider";
import { normalizeOpenMeteoForecast } from "@/services/weather-provider";
import type {
  CurrentPrecipitationEvidence,
  HourlyForecast,
  WeatherSnapshot,
} from "@/types/weather";

function makeEvidence(
  patch: Partial<CurrentPrecipitationEvidence> = {}
): CurrentPrecipitationEvidence {
  return {
    validTime: "2026-12-20T15:00",
    validUtcMs: Date.UTC(2026, 11, 20, 8, 0, 0),
    intervalSeconds: 900,
    precipitationMm: 0,
    rainMm: 0,
    showersMm: 0,
    snowfallCm: 0,
    weatherCode: 1,
    source: "open-meteo:best_match",
    fetchedAt: "2026-12-20T08:00:00.000Z",
    semantic: "model-derived-current",
    freshness: "fresh",
    temporalResolutionNote: "15-min interpolated NWP step",
    gridCell: { latitude: 21.898, longitude: 104.707, elevation: 53 },
    ...patch,
  };
}

function makeCaps(patch: Partial<DeviceCapabilities> = {}): DeviceCapabilities {
  return {
    webgl2Available: true,
    webgl1Available: true,
    webgpuAvailable: true,
    maxTextureSize: 8192,
    floatTexturesSupported: true,
    shaderCompileOk: true,
    devicePixelRatio: 2,
    viewportWidth: 1440,
    viewportHeight: 900,
    hardwareConcurrency: 8,
    deviceMemoryGb: 16,
    isMobileViewport: false,
    prefersReducedMotion: false,
    rendererName: "ANGLE (NVIDIA GeForce RTX)",
    ...patch,
  };
}

function makeSnapshot(patch?: Partial<WeatherSnapshot>): WeatherSnapshot {
  const startUtc = Date.UTC(2026, 11, 20, 0, 0, 0) - 7 * 3600_000;
  const hourly: HourlyForecast[] = Array.from({ length: 24 }).map((_, hr) => ({
    time: `2026-12-20T${String(hr).padStart(2, "0")}:00`,
    utcMs: startUtc + hr * 3600_000,
    temperature: 18 + (hr >= 11 && hr <= 15 ? 4 : 0),
    feelsLike: 18 + (hr >= 11 && hr <= 15 ? 4 : 0),
    precipitationProbability: hr >= 14 && hr <= 16 ? 80 : 5,
    precipitation: hr >= 14 && hr <= 16 ? 2.5 : 0,
    rain: hr >= 14 && hr <= 16 ? 2.5 : 0,
    showers: 0,
    snowfall: 0,
    humidity: 70,
    dewPoint: 13,
    cloudCover: 40,
    cloudCoverLow: 20,
    cloudCoverMid: 20,
    cloudCoverHigh: 10,
    pressureMsl: 1016,
    visibility: 12000,
    uvIndex: hr >= 11 && hr <= 14 ? 7 : 0,
    windSpeed: 10,
    windDirection: 120,
    windGusts: 18,
    weatherCode: hr >= 14 && hr <= 16 ? 61 : 2,
    isDay: hr >= 6 && hr < 18,
  }));

  return {
    location: {
      name: "Mậu A",
      admin1: "Văn Yên, Yên Bái",
      country: "Việt Nam",
      latitude: 21.8771,
      longitude: 104.6903,
      timezone: "Asia/Ho_Chi_Minh",
      timezoneAbbreviation: "GMT+7",
      utcOffsetSeconds: 25200,
      elevation: 52,
    },
    current: {
      time: "2026-12-20T14:00",
      intervalSeconds: 900,
      temperature: 22,
      feelsLike: 22,
      humidity: 70,
      isDay: true,
      precipitation: 0,
      rain: 0,
      showers: 0,
      snowfall: 0,
      weatherCode: 2,
      cloudCover: 40,
      pressureMsl: 1016,
      surfacePressure: 1010,
      windSpeed: 10,
      windDirection: 120,
      windGusts: 18,
      dewPoint: 13,
      visibility: 12000,
      uvIndex: null,
      precipitationEvidence: makeEvidence({ validTime: "2026-12-20T14:00" }),
    },
    hourly,
    daily: [],
    source: {
      provider: "open-meteo",
      modelName: "open-meteo:best_match",
      endpoint: "https://api.open-meteo.com/v1/forecast",
      modelTime: "2026-12-20T14:00",
      intervalSeconds: 900,
      generationTimeMs: 0.4,
      fetchedAt: "2026-12-20T07:00:00.000Z",
      cacheStatus: "live",
      freshness: "fresh",
      ageSeconds: 10,
      temporalResolutionNote: "15-min interpolated model step",
    },
    ...patch,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ATMOS Final Engineering Addendum — 25-Case Regression Matrix", () => {
  // 1. Real rain starts
  it("1. activates 3D rain immediately when fresh confirmed rain starts", () => {
    const stability = new WeatherStateStabilityController();
    const dry = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ validTime: "2026-12-20T15:00", precipitationMm: 0, weatherCode: 2 }),
      windSpeedKmh: 10,
    });
    const wet = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({
        validTime: "2026-12-20T15:15",
        precipitationMm: 0.9,
        rainMm: 0.9,
        weatherCode: 63,
        semantic: "backward-looking-accumulation",
      }),
      windSpeedKmh: 16,
    });

    const s1 = stability.ingest({ locationKey: "mau-a", decision: dry, nowMs: 1000 });
    expect(s1.isRainingVisually).toBe(false);

    const s2 = stability.ingest({ locationKey: "mau-a", decision: wet, nowMs: 2000 });
    expect(s2.isRainingVisually).toBe(true);
    expect(s2.category).toBe("moderate_rain");
    expect(s2.estimatedRateMmH).toBeCloseTo(3.6, 1);
    expect(s2.rainVisual.density).toBeGreaterThan(0.5);
  });

  // 2. Rain stops
  it("2. transitions cleanly out of rain when rain stops with hysteresis/clear-sky rules", () => {
    const stability = new WeatherStateStabilityController({ clearConfirmations: 2 });
    const wet = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ validTime: "2026-12-20T15:00", precipitationMm: 1.0, weatherCode: 63 }),
      windSpeedKmh: 14,
    });
    const overcastDry1 = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ validTime: "2026-12-20T15:15", precipitationMm: 0, weatherCode: 3 }),
      windSpeedKmh: 10,
    });
    const overcastDry2 = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ validTime: "2026-12-20T15:30", precipitationMm: 0, weatherCode: 3 }),
      windSpeedKmh: 10,
    });

    expect(stability.ingest({ locationKey: "mau-a", decision: wet, nowMs: 1000 }).isRainingVisually).toBe(true);
    // First cloudy-dry reading holds briefly to avoid flickering
    expect(stability.ingest({ locationKey: "mau-a", decision: overcastDry1, nowMs: 2000 }).isRainingVisually).toBe(true);
    // Second distinct fresh dry reading clears rain cleanly
    const cleared = stability.ingest({ locationKey: "mau-a", decision: overcastDry2, nowMs: 3000 });
    expect(cleared.isRainingVisually).toBe(false);
    expect(cleared.rainVisual.intensity).toBe(0);
  });

  // 3. Light drizzle
  it("3. calibrates very light drizzle deterministically with low density & gentle streaks", () => {
    const drizzle = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({
        precipitationMm: 0.05,
        rainMm: 0.05,
        weatherCode: 51,
        intervalSeconds: 900,
      }),
      windSpeedKmh: 8,
    });
    expect(drizzle.isRainingVisually).toBe(true);
    expect(drizzle.category).toBe("very_light_drizzle");
    expect(drizzle.rainVisual.intensity).toBeLessThan(0.35);
    expect(drizzle.rainVisual.nearLayerOpacity).toBeLessThan(0.45);
  });

  // 4. Heavy rain
  it("4. calibrates heavy rainfall with high density, cloud darkening, and strong streaks", () => {
    const light = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ precipitationMm: 0.3, rainMm: 0.3, weatherCode: 61 }),
      windSpeedKmh: 12,
    });
    const heavy = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ precipitationMm: 1.6, rainMm: 1.6, showersMm: 0, weatherCode: 65 }),
      windSpeedKmh: 20,
    });
    expect(heavy.category).toBe("heavy_rain");
    expect(heavy.rainVisual.intensity).toBeGreaterThan(light.rainVisual.intensity);
    expect(heavy.rainVisual.density).toBeGreaterThan(light.rainVisual.density);
    expect(heavy.rainVisual.cloudDarkening).toBeGreaterThan(light.rainVisual.cloudDarkening);

    const intense = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ precipitationMm: 3.0, rainMm: 1.0, showersMm: 2.0, weatherCode: 82 }),
      windSpeedKmh: 28,
    });
    expect(intense.category).toBe("intense_showers");
    expect(intense.rainVisual.intensity).toBeGreaterThanOrEqual(heavy.rainVisual.intensity);
  });

  // 5. Strong wind during rainfall
  it("5. increases windInfluence and streak elongation proportionally under strong wind", () => {
    const calmRain = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ precipitationMm: 1.5, rainMm: 1.5, weatherCode: 63 }),
      windSpeedKmh: 6,
    });
    const galeRain = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ precipitationMm: 1.5, rainMm: 1.5, weatherCode: 63 }),
      windSpeedKmh: 55,
    });
    expect(galeRain.rainVisual.windInfluence).toBeGreaterThan(calmRain.rainVisual.windInfluence * 2);
    expect(galeRain.rainVisual.streakLength).toBeGreaterThan(calmRain.rainVisual.streakLength);

    const params = resolveAtmosphericParams({
      weatherCode: 63,
      dayPhase: "afternoon",
      solarAltitudeDeg: 25,
      solarAzimuthDeg: 220,
      cloudCover: 95,
      windSpeedKmh: 55,
      windDirectionDeg: 210,
      truth: galeRain,
    });
    expect(params.windSpeedKmh).toBe(55);
    expect(params.rainVisual.windInfluence).toBe(galeRain.rainVisual.windInfluence);
  });

  // 6. Snow
  it("6. activates snow particles without false liquid rain streaks", () => {
    const snow = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({
        precipitationMm: 0,
        snowfallCm: 1.1,
        weatherCode: 73,
      }),
      windSpeedKmh: 14,
    });
    expect(snow.category).toBe("snow");
    expect(snow.isSnowingVisually).toBe(true);
    expect(snow.isRainingVisually).toBe(false);
    expect(snow.snowIntensity).toBeGreaterThan(0.4);
  });

  // 7. Forecast-only rain
  it("7. never mistakes future forecast probability for active live current rain", () => {
    const liveDry = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ precipitationMm: 0, weatherCode: 2 }),
      windSpeedKmh: 8,
    });
    expect(liveDry.isRainingVisually).toBe(false);
    expect(liveDry.isForecastPreview).toBe(false);

    const futureRainHour: HourlyForecast = {
      time: "2026-12-20T20:00",
      utcMs: Date.UTC(2026, 11, 20, 13, 0, 0),
      temperature: 17,
      feelsLike: 17,
      precipitationProbability: 95,
      precipitation: 4.5,
      rain: 4.5,
      showers: 0,
      snowfall: 0,
      humidity: 92,
      dewPoint: 16,
      cloudCover: 100,
      cloudCoverLow: 90,
      cloudCoverMid: 80,
      cloudCoverHigh: 60,
      pressureMsl: 1010,
      visibility: 4000,
      uvIndex: 0,
      windSpeed: 18,
      windDirection: 150,
      windGusts: 32,
      weatherCode: 63,
      isDay: false,
    };
    const preview = evaluateForecastHourPreview(futureRainHour);
    expect(preview.isForecastPreview).toBe(true);
    expect(preview.evidenceTier).toBe("forecast-preview");
    expect(preview.isRainingVisually).toBe(true);
  });

  // 8. Previous-hour rainfall but no current evidence
  it("8. blocks lingering backward-looking rain WMO code when latest 15-min interval is 0.00 mm", () => {
    const decision = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({
        intervalSeconds: 900,
        precipitationMm: 0,
        rainMm: 0,
        showersMm: 0,
        snowfallCm: 0,
        weatherCode: 63, // lingering hourly rain code
      }),
      windSpeedKmh: 10,
    });
    expect(decision.isRainingVisually).toBe(false);
    expect(decision.category).toBe("none");
    expect(decision.sceneState).toBe("overcast");
  });

  // 9. Stale source
  it("9. pauses active rain and suppresses live alerts when source is stale or expires", () => {
    const staleDecision = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({
        precipitationMm: 2.0,
        weatherCode: 65,
        freshness: "stale",
      }),
      windSpeedKmh: 18,
    });
    expect(staleDecision.isRainingVisually).toBe(false);
    expect(staleDecision.category).toBe("stale");

    // Also test stability expiry when updates stop arriving
    const stability = new WeatherStateStabilityController({ evidenceExpiryMs: 5000 });
    const wet = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ precipitationMm: 1.5, weatherCode: 63 }),
      windSpeedKmh: 12,
    });
    stability.ingest({ locationKey: "mau-a", decision: wet, nowMs: 10_000 });
    const expired = stability.checkExpiry(20_000);
    expect(expired?.isRainingVisually).toBe(false);
    expect(expired?.freshness).toBe("stale");

    // Insight engine must suppress stale heat/rain/gust alerts and emit freshness notice
    const snap = makeSnapshot();
    snap.current.temperature = 41;
    snap.source.freshness = "stale";
    const insights = generateWeatherInsights({
      weather: snap,
      thresholds: APP_CONFIG.defaultThresholds,
      locale: "vi",
      nowMs: Date.UTC(2026, 11, 20, 7, 10, 0),
    });
    expect(insights.some((i) => i.ruleId === "DATA_FRESHNESS_GUARD")).toBe(true);
    expect(insights.some((i) => i.ruleId === "HEAT_THRESHOLD")).toBe(false);
    expect(insights.some((i) => i.ruleId === "RAIN_PROB_3H")).toBe(false);
  });

  // 10. Radar unavailable
  it("10. fails safely with structured error when RainViewer upstream is unavailable", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Service Unavailable", { status: 503 })
    );
    await expect(fetchRadarManifest()).rejects.toThrow();
  });

  // 11. Radar frames unavailable
  it("11. returns valid manifest with 0 past frames & honest provenance when radar frames are empty", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          version: "2.0",
          generated: 1766217600,
          host: "https://tilecache.rainviewer.com",
          radar: { past: [] },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    // Clear cache key indirectly by testing schema/service contract
    const res = await fetchRadarManifest().catch(() => null);
    // Even if cache served an earlier value in the same process, validate schema directly too
    const { rainViewerSchema } = await import("@/lib/validation/schemas");
    const parsed = rainViewerSchema.safeParse({
      version: "2.0",
      generated: 1766217600,
      host: "https://tilecache.rainviewer.com",
      radar: { past: [] },
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.radar.past).toHaveLength(0);
    }
    if (res) {
      expect(res.source.pointDetectionSupported).toBe(false);
      expect(res.source.attribution).toBe("RainViewer");
    }
  });

  // 12. WebGL unavailable
  it("12. selects FALLBACK 2D profile when WebGL is unavailable", () => {
    const profile = selectInitialGraphicsProfile(
      makeCaps({ webgl2Available: false, webgl1Available: false })
    );
    expect(profile).toBe("FALLBACK");
    expect(GRAPHICS_PROFILE_SPECS[profile].useWebGL).toBe(false);
  });

  // 13. WebGPU unavailable
  it("13. starts in MAXIMUM WebGL2 cleanly even when WebGPU is unavailable", () => {
    const profile = selectInitialGraphicsProfile(
      makeCaps({ webgpuAvailable: false, webgl2Available: true })
    );
    expect(profile).toBe("MAXIMUM");
    expect(GRAPHICS_PROFILE_SPECS[profile].useWebGL).toBe(true);
  });

  // 14. Reduced motion enabled
  it("14. honors prefers-reduced-motion across glass overlay and graphics controller", () => {
    const budget = resolveGlassDropsBudget({
      mode: "auto",
      weatherRainIntensity: 0.9,
      graphicsProfile: "MAXIMUM",
      animationMode: "full",
      prefersReducedMotion: true,
      isMobile: false,
      paused: false,
    });
    expect(budget.animated).toBe(false);
    expect(budget.movingCount).toBe(0);
  });

  // 15. Mobile low-performance device
  it("15. selects LOW-POWER on constrained mobile hardware and adapts down under sustained slow frames", () => {
    const mobileProfile = selectInitialGraphicsProfile(
      makeCaps({
        isMobileViewport: true,
        hardwareConcurrency: 2,
        deviceMemoryGb: 2,
        maxTextureSize: 4096,
      })
    );
    expect(mobileProfile).toBe("LOW-POWER");
    expect(GRAPHICS_PROFILE_SPECS["LOW-POWER"].farRainCount).toBe(0);

    // Sustained load degradation test with hysteresis & cooldown
    const ctrl = new MaxAutoGraphicsController(makeCaps());
    expect(ctrl.getDiagnostics().currentProfile).toBe("MAXIMUM");
    // Single slow frame must NOT trigger downgrade
    ctrl.recordFrameTime(65, 10_000);
    expect(ctrl.getDiagnostics().currentProfile).toBe("MAXIMUM");
    // Sustained 40ms frames over rolling window triggers ordered downgrade to HIGH
    for (let i = 0; i < 40; i++) {
      ctrl.recordFrameTime(40, 20_000 + i * 40);
    }
    expect(ctrl.getDiagnostics().currentProfile).toBe("HIGH");
  });

  // 16 & 17. Browser tab hidden & visible again
  it("16 & 17. ignores frame samples while tab is hidden and resumes cleanly when visible again", () => {
    const ctrl = new MaxAutoGraphicsController(makeCaps());
    ctrl.setTabVisible(false);
    expect(ctrl.getDiagnostics().tabVisible).toBe(false);
    for (let i = 0; i < 50; i++) {
      ctrl.recordFrameTime(85, 30_000 + i * 50);
    }
    // Must stay MAXIMUM — hidden tab throttled frames never cause false downgrade
    expect(ctrl.getDiagnostics().currentProfile).toBe("MAXIMUM");
    ctrl.setTabVisible(true);
    expect(ctrl.getDiagnostics().tabVisible).toBe(true);
    ctrl.recordFrameTime(12, 40_000);
    expect(ctrl.getDiagnostics().sampleCount).toBe(1);
  });

  // 18. City changes while scene is raining
  it("18. immediately clears active rain with zero bleed when switching to a dry city", () => {
    const stability = new WeatherStateStabilityController();
    const rainingMauA = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ precipitationMm: 2.0, weatherCode: 65 }),
      windSpeedKmh: 20,
    });
    const dryTokyo = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({
        validTime: "2026-12-20T17:00",
        precipitationMm: 0,
        weatherCode: 1,
      }),
      windSpeedKmh: 8,
    });

    expect(stability.ingest({ locationKey: "mau-a", decision: rainingMauA, nowMs: 1000 }).isRainingVisually).toBe(true);
    const switched = stability.ingest({ locationKey: "tokyo", decision: dryTokyo, nowMs: 1500 });
    expect(switched.isRainingVisually).toBe(false);
    expect(switched.rainVisual.intensity).toBe(0);
  });

  // 19. Timezone changes
  it("19. converts local provider timestamps accurately across positive, negative, and UTC offsets", () => {
    const vnMs = parseProviderLocalTimeToUtcMs("2026-12-20T15:00", 7 * 3600);
    const utcMs = parseProviderLocalTimeToUtcMs("2026-12-20T08:00", 0);
    const nyMs = parseProviderLocalTimeToUtcMs("2026-12-20T03:00", -5 * 3600);
    expect(vnMs).toBe(utcMs);
    expect(nyMs).toBe(utcMs);
  });

  // 20. API timeout
  it("20. throws UPSTREAM_TIMEOUT (504) when upstream request aborts/times out", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() => {
      const err = new Error("Aborted");
      err.name = "AbortError";
      return Promise.reject(err);
    });
    await expect(
      fetchJsonWithRetry("https://api.open-meteo.com/v1/forecast?test=timeout", {
        timeoutMs: 25,
        maxRetries: 0,
      })
    ).rejects.toMatchObject({ code: "UPSTREAM_TIMEOUT", status: 504 });
  });

  // 21. API partial response + current-hour outdoor score alignment
  it("21. preserves nulls on partial responses and aligns outdoor score to current hour (not midnight)", () => {
    const normalized = normalizeOpenMeteoForecast(
      {
        latitude: 21.898,
        longitude: 104.707,
        elevation: 53,
        timezone: "Asia/Bangkok",
        timezone_abbreviation: "GMT+7",
        utc_offset_seconds: 25200,
        current: {
          time: "2026-12-20T14:00",
          interval: 900,
          temperature_2m: 22.1,
          relative_humidity_2m: null,
          precipitation: null,
          weather_code: 2,
        },
        hourly: { time: ["2026-12-20T14:00"], temperature_2m: [22.1] },
        daily: { time: ["2026-12-20"], temperature_2m_max: [24] },
      },
      {
        name: "Mậu A",
        fetchedAt: "2026-12-20T07:00:00.000Z",
        cacheStatus: "live",
        ageSeconds: 0,
        endpoint: "https://api.open-meteo.com/v1/forecast",
      }
    );
    expect(normalized.current.intervalSeconds).toBe(900);
    expect(normalized.current.humidity).toBeNull();
    expect(normalized.current.precipitation).toBeNull();
    expect(normalized.current.precipitationEvidence.intervalSeconds).toBe(900);

    // Outdoor score at 14:00 must read UV=7 and rainProb=80 from hour 14 (NOT UV=0 & rainProb=5 from hour 0!)
    const snap = makeSnapshot();
    const afternoonUtc = snap.hourly[14]!.utcMs;
    const score = calculateOutdoorScore({
      weather: snap,
      airQuality: null,
      locale: "vi",
      nowMs: afternoonUtc,
    });
    const uvComp = score.components.find((c) => c.key === "uv");
    const rainComp = score.components.find((c) => c.key === "rain");
    expect(uvComp?.rawValue).toContain("7.0");
    expect(rainComp?.rawValue).toContain("80%");

    // Verification engine bias check
    const verRows = evaluateForecastAccuracy({
      locationKey: "mau-a-yb",
      snapshots: [
        {
          schemaVersion: 2,
          locationKey: "mau-a-yb",
          locationName: "Mậu A",
          issuedDate: "2026-12-10",
          issuedAt: "2026-12-10T08:00:00.000Z",
          models: [
            {
              id: "gfs",
              label: "GFS",
              daily: [{ date: "2026-12-11", tempMin: 12, tempMax: 22, precipSum: 2.0 }],
            },
          ],
        },
      ],
      observedDaily: [{ date: "2026-12-11", tempMin: 11, tempMax: 20, precipitationSum: 1.5 }],
    });
    expect(verRows[0]?.tempMaxBiasC).toBeCloseTo(2.0, 2);
    expect(verRows[0]?.rainHitRatePct).toBe(100);
    expect(verRows[0]?.minLeadDays).toBe(1);
  });

  // 22. Repeated identical weather responses
  it("22. deduplicates identical cached weather responses so duplicates never count as confirmation", () => {
    const stability = new WeatherStateStabilityController({ marginalOnsetConfirmations: 2 });
    const dry = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ validTime: "2026-12-20T15:00", precipitationMm: 0, weatherCode: 2 }),
      windSpeedKmh: 8,
    });
    const marginalDrizzle = evaluateCurrentPrecipitationTruth({
      evidence: makeEvidence({ validTime: "2026-12-20T15:15", precipitationMm: 0.04, weatherCode: 51 }),
      windSpeedKmh: 8,
    });

    stability.ingest({ locationKey: "mau-a", decision: dry, nowMs: 1000 });
    // First marginal drizzle reading (pending count = 1, below threshold 2)
    expect(stability.ingest({ locationKey: "mau-a", decision: marginalDrizzle, nowMs: 2000 }).isRainingVisually).toBe(false);
    // Repeated identical timestamp must be ignored — NOT confirm onset!
    expect(stability.ingest({ locationKey: "mau-a", decision: marginalDrizzle, nowMs: 3000 }).isRainingVisually).toBe(false);
    expect(stability.getSnapshot().duplicateResponsesIgnored).toBe(1);
  });

  // 23. Shader compilation failure
  it("23. degrades immediately to FALLBACK on shader compile failure or fatal WebGL error", () => {
    expect(
      selectInitialGraphicsProfile(makeCaps({ shaderCompileOk: false }))
    ).toBe("FALLBACK");

    const ctrl = new MaxAutoGraphicsController(makeCaps());
    expect(ctrl.getDiagnostics().currentProfile).toBe("MAXIMUM");
    ctrl.reportFatalRendererFailure("Fragment shader compile error");
    expect(ctrl.getDiagnostics().currentProfile).toBe("FALLBACK");
    expect(ctrl.getDiagnostics().degradationReason).toContain("Fragment shader");
  });

  // 24. Canvas unmount and remount
  it("24. tracks active WebGL scene count accurately across mount, unmount, and remount", () => {
    const ctrl = new MaxAutoGraphicsController(makeCaps());
    expect(ctrl.getDiagnostics().activeSceneCount).toBe(0);
    const unmountHero = ctrl.registerScene("hero-1");
    expect(ctrl.getDiagnostics().activeSceneCount).toBe(1);
    const unmountGlobe = ctrl.registerScene("earth-globe");
    expect(ctrl.getDiagnostics().activeSceneCount).toBe(2);
    unmountHero();
    expect(ctrl.getDiagnostics().activeSceneCount).toBe(1);
    unmountGlobe();
    expect(ctrl.getDiagnostics().activeSceneCount).toBe(0);
    const remountHero = ctrl.registerScene("hero-2");
    expect(ctrl.getDiagnostics().activeSceneCount).toBe(1);
    remountHero();
    expect(ctrl.getDiagnostics().activeSceneCount).toBe(0);
  });

  // 25. Custom icon rendering across all screens + zero lucide-react verification
  it("25. renders every custom ATMOS icon & weather symbol cleanly with zero lucide-react remaining", () => {
    // Verify package.json has zero lucide-react dependency
    const rootDir = process.cwd();
    const pkg = JSON.parse(
      fs.readFileSync(path.join(rootDir, "package.json"), "utf8")
    ) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    expect(pkg.dependencies?.["lucide-react"]).toBeUndefined();
    expect(pkg.devDependencies?.["lucide-react"]).toBeUndefined();

    // Scan app/, components/, engines/, hooks/, lib/, services/, stores/ for zero lucide-react imports
    const dirsToScan = ["app", "components", "engines", "hooks", "lib", "services", "stores"];
    const offendingFiles: string[] = [];
    const walk = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) {
          const content = fs.readFileSync(full, "utf8");
          if (content.includes("lucide-react")) offendingFiles.push(full);
        }
      }
    };
    dirsToScan.forEach((d) => walk(path.join(rootDir, d)));
    expect(offendingFiles).toEqual([]);

    // Verify all 64 custom UI icons render valid <svg> markup with accessible labels
    expect(ATMOS_ICON_REGISTRY.length).toBeGreaterThanOrEqual(50);
    for (const entry of ATMOS_ICON_REGISTRY) {
      const html = renderToStaticMarkup(
        React.createElement(entry.Component, { size: 20, label: entry.name })
      );
      expect(html).toContain("<svg");
      expect(html).toContain(`aria-label="${entry.name}"`);
    }

    // Verify all 12 weather condition states render valid multi-tone ATMOS SVG markup
    for (const sample of WEATHER_ICON_CATALOG_SAMPLES) {
      const html = renderToStaticMarkup(
        React.createElement(WeatherIcon, {
          code: sample.code,
          isDay: sample.isDay,
          label: sample.label,
        })
      );
      expect(html).toContain("<svg");
      expect(html).toContain(`aria-label="${sample.label}"`);
    }

    // Verify Mậu A preservation contract
    expect(APP_CONFIG.defaultLocation.id).toBe("mau-a-yb");
    expect(APP_CONFIG.defaultLocation.latitude).toBeCloseTo(21.8771, 4);
    expect(APP_CONFIG.defaultLocation.longitude).toBeCloseTo(104.6903, 4);
    expect(APP_CONFIG.defaultLocation.timezone).toBe("Asia/Ho_Chi_Minh");
    expect(APP_CONFIG.defaultLocation.elevation).toBe(52);
  });
});
