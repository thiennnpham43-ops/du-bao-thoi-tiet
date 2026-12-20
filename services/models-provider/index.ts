import { APP_CONFIG } from "@/config/app";
import {
  buildCacheKey,
  cachedFetch,
  fetchJsonWithRetry,
  ServiceError,
} from "@/services/data-cache";
import { z } from "zod";

export const FORECAST_MODELS = [
  { id: "ecmwf_ifs025", label: "ECMWF IFS", origin: "EU (0.25°)" },
  { id: "gfs_seamless", label: "GFS NOAA", origin: "US" },
  { id: "icon_seamless", label: "ICON DWD", origin: "DE" },
  { id: "jma_seamless", label: "JMA GSM", origin: "JP" },
  { id: "gem_seamless", label: "GEM CMC", origin: "CA" },
  { id: "ukmo_seamless", label: "UKMO", origin: "UK" },
] as const;

export type ForecastModelId = (typeof FORECAST_MODELS)[number]["id"];

export type ModelDayPoint = {
  date: string;
  tempMin: number | null;
  tempMax: number | null;
  precipSum: number | null;
};

export type ModelForecastSeries = {
  id: ForecastModelId;
  label: string;
  origin: string;
  currentTemp: number | null;
  currentFeelsLike: number | null;
  currentHumidity: number | null;
  currentPrecip: number | null;
  currentWeatherCode: number | null;
  daily: ModelDayPoint[];
};

export type MultiModelComparison = {
  location: {
    latitude: number;
    longitude: number;
    elevation: number | null;
    timezone: string;
  };
  models: ModelForecastSeries[];
  currentTempSummary: {
    min: number | null;
    max: number | null;
    median: number | null;
    spread: number | null;
    count: number;
  };
  fetchedAt: string;
  cacheStatus: "live" | "cache" | "stale";
};

const rawMultiModelSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  elevation: z.number().nullable().optional(),
  timezone: z.string().default("UTC"),
  current: z.record(z.string(), z.unknown()).optional(),
  hourly: z.record(z.string(), z.unknown()).optional(),
  daily: z.record(z.string(), z.unknown()).optional(),
});

function readNum(obj: Record<string, unknown> | undefined, key: string): number | null {
  if (!obj) return null;
  const v = obj[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function readNumArr(
  obj: Record<string, unknown> | undefined,
  key: string,
  idx: number
): number | null {
  if (!obj) return null;
  const arr = obj[key];
  if (!Array.isArray(arr)) return null;
  const v = arr[idx];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? null;
  const a = sorted[mid - 1];
  const b = sorted[mid];
  return a !== undefined && b !== undefined ? (a + b) / 2 : null;
}

/**
 * Fetches 4 independent global NWP weather models from Open-Meteo in parallel
 * so users see real temperature spread & rain consensus rather than trusting one model blindly.
 */
export async function fetchMultiModelComparison(params: {
  lat: number;
  lon: number;
  days?: number;
}): Promise<MultiModelComparison> {
  const days = Math.min(10, Math.max(3, params.days ?? 7));
  const key = buildCacheKey({
    provider: "om-multimodel",
    lat: params.lat,
    lon: params.lon,
    extra: `d${days}`,
  });

  const res = await cachedFetch({
    key,
    ttlMs: APP_CONFIG.cacheTtlMs.weather,
    fetcher: async () => {
      const results = await Promise.allSettled(
        FORECAST_MODELS.map(async (model) => {
          const url = new URL(APP_CONFIG.endpoints.forecast);
          url.searchParams.set("latitude", params.lat.toFixed(4));
          url.searchParams.set("longitude", params.lon.toFixed(4));
          url.searchParams.set(
            "current",
            "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code"
          );
          url.searchParams.set(
            "daily",
            "temperature_2m_min,temperature_2m_max,precipitation_sum"
          );
          url.searchParams.set("timezone", "auto");
          url.searchParams.set("forecast_days", String(days));
          url.searchParams.set("models", model.id);

          const raw = await fetchJsonWithRetry(url.toString(), {
            timeoutMs: 8000,
            maxRetries: 1,
          });
          const parsed = rawMultiModelSchema.safeParse(raw);
          if (!parsed.success) {
            throw new ServiceError("INVALID_RESPONSE", `Bad payload from ${model.id}`, 502, false);
          }
          return { model, data: parsed.data };
        })
      );

      const fulfilled = results
        .filter((r): r is PromiseFulfilledResult<{ model: (typeof FORECAST_MODELS)[number]; data: z.infer<typeof rawMultiModelSchema> }> => r.status === "fulfilled")
        .map((r) => r.value);

      if (fulfilled.length === 0) {
        throw new ServiceError("UPSTREAM_ERROR", "No weather models responded", 502, true);
      }

      const first = fulfilled[0]!.data;
      const models: ModelForecastSeries[] = fulfilled.map(({ model, data }) => {
        const times = Array.isArray(data.daily?.time)
          ? (data.daily.time as unknown[]).filter((x): x is string => typeof x === "string")
          : [];
        const daily: ModelDayPoint[] = times.map((date, idx) => ({
          date,
          tempMin: readNumArr(data.daily, "temperature_2m_min", idx),
          tempMax: readNumArr(data.daily, "temperature_2m_max", idx),
          precipSum: readNumArr(data.daily, "precipitation_sum", idx),
        }));

        return {
          id: model.id,
          label: model.label,
          origin: model.origin,
          currentTemp: readNum(data.current, "temperature_2m"),
          currentFeelsLike: readNum(data.current, "apparent_temperature"),
          currentHumidity: readNum(data.current, "relative_humidity_2m"),
          currentPrecip: readNum(data.current, "precipitation"),
          currentWeatherCode: readNum(data.current, "weather_code"),
          daily,
        };
      });

      const temps = models
        .map((m) => m.currentTemp)
        .filter((t): t is number => t !== null);
      const min = temps.length > 0 ? Math.min(...temps) : null;
      const max = temps.length > 0 ? Math.max(...temps) : null;
      const med = computeMedian(temps);

      return {
        location: {
          latitude: first.latitude,
          longitude: first.longitude,
          elevation: first.elevation ?? null,
          timezone: first.timezone,
        },
        models,
        currentTempSummary: {
          min,
          max,
          median: med !== null ? Number(med.toFixed(1)) : null,
          spread: min !== null && max !== null ? Number((max - min).toFixed(1)) : null,
          count: temps.length,
        },
      };
    },
  });

  return {
    ...res.data,
    fetchedAt: res.fetchedAt,
    cacheStatus: res.cacheStatus,
  };
}
