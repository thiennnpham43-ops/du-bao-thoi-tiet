import { APP_CONFIG } from "@/config/app";
import {
  buildCacheKey,
  cachedFetch,
  fetchJsonWithRetry,
  ServiceError,
} from "@/services/data-cache";
import { z } from "zod";

export type EnsembleDaySummary = {
  date: string;
  memberCount: number;
  tempMinP10: number | null;
  tempMinP50: number | null;
  tempMinP90: number | null;
  tempMaxP10: number | null;
  tempMaxP50: number | null;
  tempMaxP90: number | null;
  tempMaxStdDev: number | null;
  rainMembersGe05: number;
  rainMembersGe30: number;
  rainProbGe05Pct: number | null;
  rainProbGe30Pct: number | null;
  precipMedianMm: number | null;
  precipP90Mm: number | null;
};

export type EnsembleSnapshot = {
  model: "ecmwf_ifs025";
  memberCount: number;
  location: {
    latitude: number;
    longitude: number;
    elevation: number | null;
    timezone: string;
  };
  daily: EnsembleDaySummary[];
  fetchedAt: string;
  cacheStatus: "live" | "cache" | "stale";
};

const rawEnsembleSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  elevation: z.number().nullable().optional(),
  timezone: z.string().default("UTC"),
  daily: z.record(z.string(), z.unknown()).optional(),
});

function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const a = sorted[lo];
  const b = sorted[hi];
  if (a === undefined) return null;
  if (b === undefined || lo === hi) return Number(a.toFixed(1));
  return Number((a + (b - a) * (idx - lo)).toFixed(1));
}

function stdDev(values: number[]): number | null {
  if (values.length < 2) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return Number(Math.sqrt(variance).toFixed(2));
}

function extractMemberValuesAt(
  daily: Record<string, unknown>,
  prefix: string,
  dayIdx: number
): number[] {
  const vals: number[] = [];
  for (const [k, rawArr] of Object.entries(daily)) {
    if (!k.startsWith(prefix)) continue;
    if (!Array.isArray(rawArr)) continue;
    const v = rawArr[dayIdx];
    if (typeof v === "number" && Number.isFinite(v)) vals.push(v);
  }
  return vals.sort((a, b) => a - b);
}

/**
 * Fetches real 51-member ECMWF IFS ensemble predictions from Open-Meteo's free
 * Ensemble API, computing authentic P10/P50/P90 quantiles and member rain counts.
 */
export async function fetchEnsembleForecast(params: {
  lat: number;
  lon: number;
  days?: number;
}): Promise<EnsembleSnapshot> {
  const days = Math.min(14, Math.max(3, params.days ?? 10));
  const key = buildCacheKey({
    provider: "om-ensemble-ecmwf",
    lat: params.lat,
    lon: params.lon,
    extra: `d${days}`,
  });

  const res = await cachedFetch({
    key,
    ttlMs: APP_CONFIG.cacheTtlMs.weather,
    fetcher: async () => {
      const url = new URL(APP_CONFIG.endpoints.ensemble);
      url.searchParams.set("latitude", params.lat.toFixed(4));
      url.searchParams.set("longitude", params.lon.toFixed(4));
      url.searchParams.set(
        "daily",
        "temperature_2m_min,temperature_2m_max,precipitation_sum"
      );
      url.searchParams.set("models", "ecmwf_ifs025");
      url.searchParams.set("timezone", "auto");
      url.searchParams.set("forecast_days", String(days));

      const raw = await fetchJsonWithRetry(url.toString(), {
        timeoutMs: 10000,
        maxRetries: 1,
      });
      const parsed = rawEnsembleSchema.safeParse(raw);
      if (!parsed.success || !parsed.data.daily) {
        throw new ServiceError(
          "INVALID_RESPONSE",
          "Ensemble API returned unexpected format",
          502,
          false
        );
      }

      const d = parsed.data.daily;
      const dates = Array.isArray(d.time)
        ? (d.time as unknown[]).filter((x): x is string => typeof x === "string")
        : [];

      const daily: EnsembleDaySummary[] = dates.map((date, idx) => {
        const mins = extractMemberValuesAt(d, "temperature_2m_min", idx);
        const maxs = extractMemberValuesAt(d, "temperature_2m_max", idx);
        const rains = extractMemberValuesAt(d, "precipitation_sum", idx);
        const rainGe05 = rains.filter((v) => v >= 0.5).length;
        const rainGe30 = rains.filter((v) => v >= 3.0).length;
        const count = Math.max(mins.length, maxs.length, rains.length);
        return {
          date,
          memberCount: count,
          tempMinP10: percentile(mins, 0.1),
          tempMinP50: percentile(mins, 0.5),
          tempMinP90: percentile(mins, 0.9),
          tempMaxP10: percentile(maxs, 0.1),
          tempMaxP50: percentile(maxs, 0.5),
          tempMaxP90: percentile(maxs, 0.9),
          tempMaxStdDev: stdDev(maxs),
          rainMembersGe05: rainGe05,
          rainMembersGe30: rainGe30,
          rainProbGe05Pct:
            rains.length > 0 ? Math.round((rainGe05 / rains.length) * 100) : null,
          rainProbGe30Pct:
            rains.length > 0 ? Math.round((rainGe30 / rains.length) * 100) : null,
          precipMedianMm: percentile(rains, 0.5),
          precipP90Mm: percentile(rains, 0.9),
        };
      });

      const maxMembers = daily.reduce((m, day) => Math.max(m, day.memberCount), 0);

      return {
        model: "ecmwf_ifs025" as const,
        memberCount: maxMembers,
        location: {
          latitude: parsed.data.latitude,
          longitude: parsed.data.longitude,
          elevation: parsed.data.elevation ?? null,
          timezone: parsed.data.timezone,
        },
        daily,
      };
    },
  });

  return {
    ...res.data,
    fetchedAt: res.fetchedAt,
    cacheStatus: res.cacheStatus,
  };
}
