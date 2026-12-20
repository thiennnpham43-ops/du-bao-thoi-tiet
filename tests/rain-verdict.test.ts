import { describe, expect, it } from "vitest";
import {
  buildMultiDayOutlook,
  buildMultiDayReport,
  evaluateRainVerdict,
} from "@/engines/rain-verdict";
import type { HourlyForecast, WeatherSnapshot } from "@/types/weather";

function makeDayHours(
  date: string,
  overrides: (hr: number) => Partial<HourlyForecast> = () => ({})
): HourlyForecast[] {
  return Array.from({ length: 24 }).map((_, hr) => ({
    time: `${date}T${String(hr).padStart(2, "0")}:00`,
    utcMs: Date.parse(`${date}T${String(hr).padStart(2, "0")}:00:00Z`) - 7 * 3600_000,
    temperature: 17,
    feelsLike: 16,
    precipitationProbability: 0,
    precipitation: 0,
    rain: 0,
    showers: 0,
    snowfall: 0,
    humidity: 60,
    dewPoint: 9,
    cloudCover: 30,
    cloudCoverLow: 20,
    cloudCoverMid: 15,
    cloudCoverHigh: 10,
    pressureMsl: 1022,
    visibility: 12000,
    uvIndex: 2,
    windSpeed: 6,
    windDirection: 120,
    windGusts: 14,
    weatherCode: 2,
    isDay: hr >= 6 && hr < 18,
    ...overrides(hr),
  }));
}

describe("Rain verdict & multi-day analysis engine", () => {
  it("reports dry day accurately with no fabricated rain windows", () => {
    const hours = makeDayHours("2026-12-20");
    const verdict = evaluateRainVerdict(hours, "vi");
    expect(verdict.level).toBe("none");
    expect(verdict.badge).toBe("Không mưa");
    expect(verdict.windows).toHaveLength(0);
    expect(verdict.dayParts).toHaveLength(4);
    expect(verdict.totalPrecipMm).toBe(0);
  });

  it("extracts exact contiguous rain windows and session breakdowns", () => {
    const hours = makeDayHours("2026-12-25", (hr) =>
      hr >= 14 && hr <= 17
        ? {
            precipitationProbability: hr === 15 ? 85 : 55,
            precipitation: 1.5,
            rain: 1.5,
            weatherCode: 61,
            humidity: 92,
            dewPoint: 16,
          }
        : {}
    );
    const verdict = evaluateRainVerdict(hours, "vi");
    expect(verdict.level).toBe("high");
    expect(verdict.windows).toHaveLength(1);
    expect(verdict.windows[0]?.label).toBe("14:00–18:00");
    expect(verdict.windows[0]?.peakProbability).toBe(85);
    expect(verdict.totalPrecipMm).toBeCloseTo(6.0, 1);
    const afternoon = verdict.dayParts.find((p) => p.key === "afternoon")!;
    expect(afternoon.rainProbPeak).toBe(85);
  });

  it("detects morning valley fog risk from temperature–dew point spread", () => {
    const hours = makeDayHours("2026-12-22", (hr) =>
      hr === 6
        ? { temperature: 11, dewPoint: 10.2, humidity: 94, windSpeed: 3 }
        : {}
    );
    const verdict = evaluateRainVerdict(hours, "vi");
    expect(verdict.fogRisk).toBe(true);
    expect(verdict.fogNote).not.toBeNull();
  });

  it("builds multi-day report and outlook correctly across dry and wet days", () => {
    const d1 = makeDayHours("2026-12-20");
    const d2 = makeDayHours("2026-12-21");
    const d3 = makeDayHours("2026-12-22", (hr) =>
      hr >= 8 && hr <= 12
        ? { precipitationProbability: 90, precipitation: 2.0, weatherCode: 55 }
        : {}
    );
    const weather: WeatherSnapshot = {
      location: {
        name: "Mậu A",
        admin1: "Huyện Văn Yên, Yên Bái",
        country: "Việt Nam",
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
        temperature: 18.1,
        feelsLike: 17.0,
        humidity: 57,
        isDay: true,
        precipitation: 0,
        rain: 0,
        showers: 0,
        snowfall: 0,
        weatherCode: 2,
        cloudCover: 66,
        pressureMsl: 1024,
        surfacePressure: 1018,
        windSpeed: 6.2,
        windDirection: 120,
        windGusts: 16.6,
        dewPoint: 9.5,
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
          weatherCode: 2,
          source: "open-meteo:best_match",
          fetchedAt: "2026-12-20T08:00:00.000Z",
          semantic: "model-derived-current",
          freshness: "fresh",
          temporalResolutionNote: "15-min interpolated NWP step",
          gridCell: { latitude: 21.898, longitude: 104.707, elevation: 53 },
        },
      },
      hourly: [...d1, ...d2, ...d3],
      daily: [
        {
          date: "2026-12-20",
          weatherCode: 3,
          tempMax: 18.2,
          tempMin: 14.3,
          feelsLikeMax: 17.1,
          feelsLikeMin: 13.0,
          sunrise: "2026-12-20T06:30",
          sunset: "2026-12-20T17:20",
          daylightDuration: 39000,
          sunshineDuration: 18000,
          uvIndexMax: 4,
          precipitationSum: 0,
          rainSum: 0,
          showersSum: 0,
          snowfallSum: 0,
          precipitationProbabilityMax: 0,
          windSpeedMax: 9,
          windGustsMax: 18,
          windDirectionDominant: 120,
        },
        {
          date: "2026-12-21",
          weatherCode: 3,
          tempMax: 16.6,
          tempMin: 10.1,
          feelsLikeMax: 15.2,
          feelsLikeMin: 8.6,
          sunrise: "2026-12-21T06:30",
          sunset: "2026-12-21T17:20",
          daylightDuration: 39000,
          sunshineDuration: 18000,
          uvIndexMax: 3,
          precipitationSum: 0,
          rainSum: 0,
          showersSum: 0,
          snowfallSum: 0,
          precipitationProbabilityMax: 0,
          windSpeedMax: 8,
          windGustsMax: 16,
          windDirectionDominant: 110,
        },
        {
          date: "2026-12-22",
          weatherCode: 55,
          tempMax: 19.7,
          tempMin: 15.6,
          feelsLikeMax: 19.0,
          feelsLikeMin: 15.0,
          sunrise: "2026-12-22T06:31",
          sunset: "2026-12-22T17:21",
          daylightDuration: 39000,
          sunshineDuration: 6000,
          uvIndexMax: 2,
          precipitationSum: 10,
          rainSum: 10,
          showersSum: 0,
          snowfallSum: 0,
          precipitationProbabilityMax: 90,
          windSpeedMax: 11,
          windGustsMax: 22,
          windDirectionDominant: 130,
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
    };

    const reports = buildMultiDayReport(weather, "vi");
    expect(reports).toHaveLength(3);
    expect(reports[1]!.tempDeltaVsPrevMinC).toBeCloseTo(-4.2, 1);
    expect(reports[1]!.commentary).toContain("4.2°C");

    const outlook = buildMultiDayOutlook(reports, "vi");
    expect(outlook.dryDaysCount).toBe(2);
    expect(outlook.rainyDaysCount).toBe(1);
    expect(outlook.nextRainDay?.date).toBe("2026-12-22");
    expect(outlook.wettestDay?.precipMm).toBeCloseTo(10, 1);
    expect(outlook.coldestNight?.date).toBe("2026-12-21");
  });
});
