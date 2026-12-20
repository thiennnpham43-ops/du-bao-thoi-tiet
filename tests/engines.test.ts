import { describe, expect, it } from "vitest";
import { APP_CONFIG } from "@/config/app";
import {
  analyzeDeltas,
  analyzeRainWindows,
  analyzeWind,
} from "@/engines/forecast-engine";
import { generateWeatherInsights } from "@/engines/insight-engine";
import { calculateOutdoorScore } from "@/engines/scoring-engine";
import { normalizeOpenMeteoForecast } from "@/services/weather-provider";
import type { HourlyForecast, WeatherSnapshot } from "@/types/weather";

function makeHourly(overrides: Partial<HourlyForecast> = {}, count = 25): HourlyForecast[] {
  const startUtc = Date.UTC(2026, 11, 20, 8, 0, 0);
  return Array.from({ length: count }).map((_, i) => ({
    time: `2026-12-${20 + Math.floor((15 + i) / 24)}T${String((15 + i) % 24).padStart(2, "0")}:00`,
    utcMs: startUtc + i * 3600_000,
    temperature: 22,
    feelsLike: 22,
    precipitationProbability: 10,
    precipitation: 0,
    rain: 0,
    showers: 0,
    snowfall: 0,
    humidity: 60,
    dewPoint: 14,
    cloudCover: 20,
    cloudCoverLow: 10,
    cloudCoverMid: 10,
    cloudCoverHigh: 5,
    pressureMsl: 1015,
    visibility: 12000,
    uvIndex: 2,
    windSpeed: 10,
    windDirection: 90,
    windGusts: 16,
    weatherCode: 1,
    isDay: true,
    ...overrides,
  }));
}

function makeSnapshot(overrides?: Partial<WeatherSnapshot>): WeatherSnapshot {
  return {
    location: {
      name: "Hà Nội",
      latitude: 21.02,
      longitude: 105.84,
      timezone: "Asia/Bangkok",
      timezoneAbbreviation: "GMT+7",
      utcOffsetSeconds: 25200,
      elevation: 10,
    },
    current: {
      time: "2026-12-20T15:00",
      intervalSeconds: 900,
      temperature: 22,
      feelsLike: 22,
      humidity: 60,
      isDay: true,
      precipitation: 0,
      rain: 0,
      showers: 0,
      snowfall: 0,
      weatherCode: 1,
      cloudCover: 20,
      pressureMsl: 1015,
      surfacePressure: 1013,
      windSpeed: 10,
      windDirection: 90,
      windGusts: 16,
      dewPoint: 14,
      visibility: 12000,
      uvIndex: 2,
      precipitationEvidence: {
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
        gridCell: { latitude: 21.02, longitude: 105.84, elevation: 10 },
      },
    },
    hourly: makeHourly(),
    daily: [],
    source: {
      provider: "open-meteo",
      modelName: "open-meteo:best_match",
      endpoint: "https://api.open-meteo.com/v1/forecast",
      modelTime: "2026-12-20T15:00",
      intervalSeconds: 900,
      generationTimeMs: 0.2,
      fetchedAt: "2026-12-20T08:00:00.000Z",
      cacheStatus: "live",
      freshness: "fresh",
      ageSeconds: 30,
      temporalResolutionNote: "15-min model-derived step",
    },
    ...overrides,
  };
}

describe("Forecast analysis engine", () => {
  it("computes temperature & pressure deltas across 3/6/12/24h", () => {
    const hourly = makeHourly();
    hourly[0]!.temperature = 20;
    hourly[3]!.temperature = 23;
    hourly[6]!.temperature = 26;
    const deltas = analyzeDeltas({
      hourly,
      startIdx: 0,
      selector: (h) => h.temperature,
      steadyThreshold: 0.5,
    });
    expect(deltas.find((d) => d.hoursAhead === 3)?.delta).toBe(3);
    expect(deltas.find((d) => d.hoursAhead === 6)?.direction).toBe("rising");
  });

  it("distinguishes mean probability from peak probability in rain windows", () => {
    const hourly = makeHourly({ precipitationProbability: 10, precipitation: 0 });
    hourly[2]!.precipitationProbability = 90;
    hourly[2]!.precipitation = 3.5;
    const windows = analyzeRainWindows(hourly, 0);
    const w3 = windows.find((w) => w.horizonHours === 3)!;
    expect(w3.peakProbability).toBe(90);
    expect(w3.averageProbability).toBe(Math.round((10 + 10 + 90) / 3));
    expect(w3.totalPrecipitationMm).toBeCloseTo(3.5, 2);
  });

  it("summarizes wind speeds and circular dominant direction", () => {
    const hourly = makeHourly({ windSpeed: 12, windGusts: 20, windDirection: 350 });
    hourly[1]!.windDirection = 10;
    const summary = analyzeWind(hourly, 0, 2);
    expect(summary.averageSpeedKmh).toBe(12);
    expect(summary.maxGustKmh).toBe(20);
    // Circular average of 350° and 10° must be ~0° (North), not 180° (South)
    expect(summary.dominantDirectionDeg === 0 || summary.dominantDirectionDeg === 360).toBe(true);
  });
});

describe("Outdoor suitability score engine", () => {
  it("scores ideal weather highly with 100% completeness", () => {
    const res = calculateOutdoorScore({
      weather: makeSnapshot(),
      airQuality: {
        time: "2026-12-20T15:00",
        europeanAqi: 20,
        usAqi: 30,
        pm2_5: 6,
        pm10: 10,
        carbonMonoxide: 200,
        nitrogenDioxide: 5,
        sulphurDioxide: 2,
        ozone: 40,
      },
      locale: "vi",
      nowMs: Date.UTC(2026, 11, 20, 8, 0, 0),
    });
    expect(res.dataCompleteness).toBe(100);
    expect(res.score).not.toBeNull();
    expect(res.score!).toBeGreaterThanOrEqual(85);
    expect(res.status).toBe("good");
  });

  it("returns null score when data completeness drops below 50%", () => {
    const w = makeSnapshot();
    w.current.temperature = null;
    w.current.feelsLike = null;
    w.current.windSpeed = null;
    w.current.windGusts = null;
    w.current.uvIndex = null;
    w.current.precipitation = null;
    w.hourly = makeHourly({
      precipitationProbability: null,
      precipitation: null,
      uvIndex: null,
    });

    const res = calculateOutdoorScore({
      weather: w,
      airQuality: null,
      locale: "en",
      nowMs: Date.UTC(2026, 11, 20, 8, 0, 0),
    });
    expect(res.dataCompleteness).toBeLessThan(50);
    expect(res.score).toBeNull();
    expect(res.status).toBe("insufficient");
  });
});

describe("Insight rule engine", () => {
  it("triggers rain alert from live forecast and suppresses stale alerts", () => {
    const hourly = makeHourly();
    hourly[1]!.precipitationProbability = 85;
    hourly[1]!.precipitation = 6.2;

    const live = generateWeatherInsights({
      weather: makeSnapshot({ hourly }),
      thresholds: APP_CONFIG.defaultThresholds,
      locale: "vi",
      nowMs: hourly[0]!.utcMs,
    });
    expect(live.some((i) => i.ruleId === "RAIN_PROB_3H" && i.severity === "warning")).toBe(true);

    const staleWeather = makeSnapshot({ hourly });
    staleWeather.source.ageSeconds = 5 * 3600;
    const stale = generateWeatherInsights({
      weather: staleWeather,
      thresholds: APP_CONFIG.defaultThresholds,
      locale: "vi",
      nowMs: hourly[0]!.utcMs,
    });
    expect(stale.some((i) => i.ruleId === "RAIN_PROB_3H")).toBe(false);
  });
});

describe("Open-Meteo normalizer validation", () => {
  it("preserves missing nulls and rejects invalid payloads", () => {
    const normalized = normalizeOpenMeteoForecast(
      {
        latitude: 21.05,
        longitude: 105.89,
        timezone: "Asia/Bangkok",
        timezone_abbreviation: "GMT+7",
        utc_offset_seconds: 25200,
        current: {
          time: "2026-12-20T15:00",
          temperature_2m: 17.2,
          relative_humidity_2m: null,
        },
        hourly: { time: ["2026-12-20T15:00"], temperature_2m: [17.2] },
        daily: { time: ["2026-12-20"], temperature_2m_max: [21] },
      },
      {
        name: "Hà Nội",
        fetchedAt: "2026-12-20T08:00:00.000Z",
        cacheStatus: "live",
        ageSeconds: 0,
        endpoint: "https://api.open-meteo.com/v1/forecast",
      }
    );
    expect(normalized.current.temperature).toBe(17.2);
    expect(normalized.current.humidity).toBeNull();
    expect(normalized.current.pressureMsl).toBeNull();

    expect(() =>
      normalizeOpenMeteoForecast(
        { broken: true },
        {
          name: "Bad",
          fetchedAt: "2026-12-20T08:00:00.000Z",
          cacheStatus: "live",
          ageSeconds: 0,
          endpoint: "https://api.open-meteo.com/v1/forecast",
        }
      )
    ).toThrow();
  });
});
