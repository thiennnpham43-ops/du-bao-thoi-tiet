import { describe, expect, it } from "vitest";
import { buildDailyLivingAdvice } from "@/engines/living-advice";
import { evaluateForecastAccuracy } from "@/engines/verification";
import type { HourlyForecast, WeatherSnapshot } from "@/types/weather";

function makeWeather(overrides?: Partial<WeatherSnapshot>, hrPatch?: Partial<HourlyForecast>): WeatherSnapshot {
  const hourly: HourlyForecast[] = Array.from({ length: 24 }).map((_, hr) => ({
    time: `2026-12-20T${String(hr).padStart(2, "0")}:00`,
    utcMs: Date.parse(`2026-12-20T${String(hr).padStart(2, "0")}:00:00Z`) - 7 * 3600_000,
    temperature: hr < 7 ? 10 : 18,
    feelsLike: hr < 7 ? 9 : 17,
    precipitationProbability: 5,
    precipitation: 0,
    rain: 0,
    showers: 0,
    snowfall: 0,
    humidity: 58,
    dewPoint: 9,
    cloudCover: 35,
    cloudCoverLow: 20,
    cloudCoverMid: 15,
    cloudCoverHigh: 10,
    pressureMsl: 1022,
    visibility: 15000,
    uvIndex: 3,
    windSpeed: 8,
    windDirection: 100,
    windGusts: 16,
    weatherCode: 2,
    isDay: hr >= 6 && hr < 18,
    ...hrPatch,
  }));

  return {
    location: {
      name: "Mậu A",
      latitude: 21.8771,
      longitude: 104.6903,
      timezone: "Asia/Ho_Chi_Minh",
      timezoneAbbreviation: "GMT+7",
      utcOffsetSeconds: 25200,
      elevation: 52,
    },
    current: {
      time: "2026-12-20T15:00",
      intervalSeconds: 900,
      temperature: 17,
      feelsLike: 16,
      humidity: 58,
      isDay: true,
      precipitation: 0,
      rain: 0,
      showers: 0,
      snowfall: 0,
      weatherCode: 2,
      cloudCover: 35,
      pressureMsl: 1022,
      surfacePressure: 1016,
      windSpeed: 8,
      windDirection: 100,
      windGusts: 16,
      dewPoint: 9,
      visibility: 15000,
      uvIndex: 3,
      precipitationEvidence: {
        validTime: "2026-12-20T15:00",
        validUtcMs: Date.UTC(2026, 11, 20, 8, 0, 0),
        intervalSeconds: 900,
        precipitationMm: 0,
        rainMm: 0,
        showersMm: 0,
        snowfallCm: 0,
        weatherCode: 2,
        source: "open-meteo:best_match",
        fetchedAt: "2026-12-20T08:00:00.000Z",
        semantic: "model-derived-current",
        freshness: "fresh",
        temporalResolutionNote: "15-min interpolated NWP step",
        gridCell: { latitude: 21.898, longitude: 104.707, elevation: 53 },
      },
    },
    hourly,
    daily: [
      {
        date: "2026-12-20",
        weatherCode: 2,
        tempMax: 18,
        tempMin: 10,
        feelsLikeMax: 17,
        feelsLikeMin: 9,
        sunrise: "2026-12-20T06:30",
        sunset: "2026-12-20T17:20",
        daylightDuration: 39000,
        sunshineDuration: 20000,
        uvIndexMax: 4,
        precipitationSum: 0,
        rainSum: 0,
        showersSum: 0,
        snowfallSum: 0,
        precipitationProbabilityMax: 5,
        windSpeedMax: 10,
        windGustsMax: 18,
        windDirectionDominant: 100,
      },
      {
        date: "2026-12-21",
        weatherCode: 1,
        tempMax: 19,
        tempMin: 10,
        feelsLikeMax: 18,
        feelsLikeMin: 9,
        sunrise: "2026-12-21T06:30",
        sunset: "2026-12-21T17:20",
        daylightDuration: 39000,
        sunshineDuration: 22000,
        uvIndexMax: 4,
        precipitationSum: 0,
        rainSum: 0,
        showersSum: 0,
        snowfallSum: 0,
        precipitationProbabilityMax: 0,
        windSpeedMax: 8,
        windGustsMax: 15,
        windDirectionDominant: 110,
      },
    ],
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
      ageSeconds: 0,
      temporalResolutionNote: "15-min model-derived step",
    },
    ...overrides,
  };
}

describe("Daily living advice engine", () => {
  it("recommends good drying & warm clothes on a dry cool northern winter day", () => {
    const tips = buildDailyLivingAdvice({
      weather: makeWeather(),
      airQuality: null,
      locale: "vi",
    });
    expect(tips).toHaveLength(4);
    expect(tips.find((t) => t.id === "laundry")?.status).toBe("good");
    expect(tips.find((t) => t.id === "clothing")?.status).toBe("caution");
  });

  it("flags indoor drying and raincoat during heavy rain", () => {
    const tips = buildDailyLivingAdvice({
      weather: makeWeather(undefined, { precipitationProbability: 90, precipitation: 2.0 }),
      airQuality: null,
      locale: "vi",
    });
    expect(tips.find((t) => t.id === "laundry")?.status).toBe("avoid");
    expect(tips.find((t) => t.id === "commute")?.status).toBe("avoid");
  });
});

describe("Forecast verification evaluator", () => {
  it("computes real MAE and rain hit rate strictly for future lead dates", () => {
    const rows = evaluateForecastAccuracy({
      locationKey: "mau-a-yb",
      snapshots: [
        {
          locationKey: "mau-a-yb",
          locationName: "Mậu A",
          issuedDate: "2026-12-10",
          issuedAt: "2026-12-10T08:00:00.000Z",
          models: [
            {
              id: "ecmwf_ifs025",
              label: "ECMWF IFS",
              daily: [
                { date: "2026-12-10", tempMin: 12, tempMax: 20, precipSum: 0 }, // same-day ignored
                { date: "2026-12-11", tempMin: 11, tempMax: 19, precipSum: 4.0 },
                { date: "2026-12-12", tempMin: 10, tempMax: 18, precipSum: 0.0 },
              ],
            },
          ],
        },
      ],
      observedDaily: [
        { date: "2026-12-11", tempMin: 12, tempMax: 20, precipitationSum: 3.0 }, // err 1 / 1, rain HIT
        { date: "2026-12-12", tempMin: 10, tempMax: 20, precipitationSum: 0.1 }, // err 0 / 2, dry HIT
      ],
    });

    expect(rows).toHaveLength(1);
    expect(rows[0]?.samples).toBe(2);
    expect(rows[0]?.tempMaxMaeC).toBeCloseTo(1.5, 2);
    expect(rows[0]?.tempMinMaeC).toBeCloseTo(0.5, 2);
    expect(rows[0]?.rainHits).toBe(2);
    expect(rows[0]?.rainTotal).toBe(2);
  });
});
