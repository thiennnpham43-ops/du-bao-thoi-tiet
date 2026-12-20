import { isPrecipitationCode } from "@/config/wmo";
import { rollingAverage } from "@/lib/calculations/units";
import type { HourlyForecast } from "@/types/weather";

export type DeltaMetric = {
  hoursAhead: 3 | 6 | 12 | 24;
  startValue: number | null;
  endValue: number | null;
  delta: number | null;
  direction: "rising" | "falling" | "steady" | "unavailable";
};

export type RainWindowAnalysis = {
  horizonHours: 1 | 3 | 6 | 12 | 24;
  averageProbability: number | null;
  peakProbability: number | null;
  peakHourLocal: string | null;
  totalPrecipitationMm: number | null;
  hasPrecipWeatherCode: boolean;
  riskLevel: "none" | "low" | "moderate" | "high" | "unavailable";
};

export type WindAnalysis = {
  averageSpeedKmh: number | null;
  maxSpeedKmh: number | null;
  maxGustKmh: number | null;
  dominantDirectionDeg: number | null;
  directionShiftDeg: number | null;
};

/**
 * Returns the index in `hourly` closest to current local time (`nowMs`).
 */
export function findCurrentHourIndex(
  hourly: HourlyForecast[],
  nowMs: number = Date.now()
): number {
  if (hourly.length === 0) return 0;
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < hourly.length; i++) {
    const h = hourly[i];
    if (!h) continue;
    const diff = Math.abs(h.utcMs - nowMs);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function analyzeDeltas(params: {
  hourly: HourlyForecast[];
  startIdx: number;
  selector: (h: HourlyForecast) => number | null;
  steadyThreshold: number;
}): DeltaMetric[] {
  const { hourly, startIdx, selector, steadyThreshold } = params;
  const base = hourly[startIdx];
  const startValue = base ? selector(base) : null;

  const horizons: Array<3 | 6 | 12 | 24> = [3, 6, 12, 24];
  return horizons.map((hoursAhead) => {
    const target = hourly[startIdx + hoursAhead];
    const endValue = target ? selector(target) : null;
    if (startValue === null || endValue === null) {
      return {
        hoursAhead,
        startValue,
        endValue,
        delta: null,
        direction: "unavailable",
      };
    }
    const delta = endValue - startValue;
    const direction =
      Math.abs(delta) <= steadyThreshold
        ? "steady"
        : delta > 0
        ? "rising"
        : "falling";
    return { hoursAhead, startValue, endValue, delta, direction };
  });
}

/**
 * Computes precipitation risk windows over 1/3/6/12/24h strictly combining
 * average probability, peak timing, summed precipitation, and WMO code.
 * Never presents max probability alone as "whole-day chance".
 */
export function analyzeRainWindows(
  hourly: HourlyForecast[],
  startIdx: number
): RainWindowAnalysis[] {
  const horizons: Array<1 | 3 | 6 | 12 | 24> = [1, 3, 6, 12, 24];
  return horizons.map((horizonHours) => {
    const slice = hourly.slice(startIdx, startIdx + horizonHours);
    if (slice.length === 0) {
      return {
        horizonHours,
        averageProbability: null,
        peakProbability: null,
        peakHourLocal: null,
        totalPrecipitationMm: null,
        hasPrecipWeatherCode: false,
        riskLevel: "unavailable",
      };
    }

    let probSum = 0;
    let probCount = 0;
    let peakProb: number | null = null;
    let peakHourLocal: string | null = null;
    let precipSum = 0;
    let precipCount = 0;
    let hasPrecipCode = false;

    for (const h of slice) {
      if (h.precipitationProbability !== null) {
        probSum += h.precipitationProbability;
        probCount += 1;
        if (peakProb === null || h.precipitationProbability > peakProb) {
          peakProb = h.precipitationProbability;
          peakHourLocal = h.time;
        }
      }
      const vol = h.precipitation ?? ((h.rain ?? 0) + (h.showers ?? 0) + (h.snowfall ?? 0));
      if (h.precipitation !== null || h.rain !== null || h.showers !== null || h.snowfall !== null) {
        precipSum += vol;
        precipCount += 1;
      }
      if (isPrecipitationCode(h.weatherCode)) {
        hasPrecipCode = true;
      }
    }

    const averageProbability =
      probCount > 0 ? Math.round(probSum / probCount) : null;
    const totalPrecipitationMm =
      precipCount > 0 ? Number(precipSum.toFixed(2)) : null;

    let riskLevel: RainWindowAnalysis["riskLevel"] = "unavailable";
    if (averageProbability !== null || totalPrecipitationMm !== null) {
      const score =
        (averageProbability ?? 0) * 0.55 +
        (peakProb ?? 0) * 0.25 +
        Math.min((totalPrecipitationMm ?? 0) * 12, 45) +
        (hasPrecipCode ? 10 : 0);
      if (score < 12 && (totalPrecipitationMm ?? 0) < 0.1) riskLevel = "none";
      else if (score < 32) riskLevel = "low";
      else if (score < 62) riskLevel = "moderate";
      else riskLevel = "high";
    }

    return {
      horizonHours,
      averageProbability,
      peakProbability: peakProb,
      peakHourLocal,
      totalPrecipitationMm,
      hasPrecipWeatherCode: hasPrecipCode,
      riskLevel,
    };
  });
}

export function analyzeWind(
  hourly: HourlyForecast[],
  startIdx: number,
  windowHours = 24
): WindAnalysis {
  const slice = hourly.slice(startIdx, startIdx + windowHours);
  const speeds = slice
    .map((h) => h.windSpeed)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const gusts = slice
    .map((h) => h.windGusts)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const dirs = slice
    .map((h) => h.windDirection)
    .filter((v): v is number => v !== null && Number.isFinite(v));

  let dominantDirectionDeg: number | null = null;
  if (dirs.length > 0) {
    let sinSum = 0;
    let cosSum = 0;
    for (const d of dirs) {
      const rad = (d * Math.PI) / 180;
      sinSum += Math.sin(rad);
      cosSum += Math.cos(rad);
    }
    dominantDirectionDeg =
      ((Math.atan2(sinSum, cosSum) * 180) / Math.PI + 360) % 360;
  }

  let directionShiftDeg: number | null = null;
  const firstDir = dirs[0];
  const lastDir = dirs[dirs.length - 1];
  if (firstDir !== undefined && lastDir !== undefined) {
    let diff = Math.abs(lastDir - firstDir) % 360;
    if (diff > 180) diff = 360 - diff;
    directionShiftDeg = Math.round(diff);
  }

  return {
    averageSpeedKmh:
      speeds.length > 0
        ? Number((speeds.reduce((a, b) => a + b, 0) / speeds.length).toFixed(1))
        : null,
    maxSpeedKmh: speeds.length > 0 ? Math.max(...speeds) : null,
    maxGustKmh: gusts.length > 0 ? Math.max(...gusts) : null,
    dominantDirectionDeg:
      dominantDirectionDeg !== null ? Math.round(dominantDirectionDeg) : null,
    directionShiftDeg,
  };
}

export function buildTemperatureSeriesWithTrend(hourly: HourlyForecast[]) {
  const temps = hourly.map((h) => h.temperature);
  const smoothed = rollingAverage(temps, 3);
  return hourly.map((h, i) => ({
    time: h.time,
    utcMs: h.utcMs,
    temperatureRaw: h.temperature,
    feelsLikeRaw: h.feelsLike,
    temperatureSmoothed: smoothed[i] !== null && smoothed[i] !== undefined ? Number(smoothed[i]!.toFixed(1)) : null,
  }));
}
