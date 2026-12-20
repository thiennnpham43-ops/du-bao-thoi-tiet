import { APP_CONFIG } from "@/config/app";
import { parseProviderLocalTimeToUtcMs } from "@/lib/time/timezone";
import { openMeteoAirQualitySchema } from "@/lib/validation/schemas";
import {
  buildCacheKey,
  cachedFetch,
  fetchJsonWithRetry,
  ServiceError,
} from "@/services/data-cache";
import type { AirQualityHourly, AirQualitySnapshot } from "@/types/weather";

const AQ_VARS = [
  "european_aqi",
  "us_aqi",
  "pm10",
  "pm2_5",
  "carbon_monoxide",
  "nitrogen_dioxide",
  "sulphur_dioxide",
  "ozone",
].join(",");

function pickAt<T>(arr: Array<T | null> | undefined, i: number): T | null {
  if (!arr || i < 0 || i >= arr.length) return null;
  const val = arr[i];
  return val === undefined ? null : val;
}

export async function fetchAirQuality(params: {
  lat: number;
  lon: number;
}): Promise<AirQualitySnapshot> {
  const endpoint = APP_CONFIG.endpoints.airQuality;
  const key = buildCacheKey({
    provider: "om-aq",
    lat: params.lat,
    lon: params.lon,
  });

  const url = new URL(endpoint);
  url.searchParams.set("latitude", params.lat.toFixed(4));
  url.searchParams.set("longitude", params.lon.toFixed(4));
  url.searchParams.set("current", AQ_VARS);
  url.searchParams.set("hourly", AQ_VARS);
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("forecast_days", "3");

  const res = await cachedFetch({
    key,
    ttlMs: APP_CONFIG.cacheTtlMs.airQuality,
    fetcher: () => fetchJsonWithRetry(url.toString()),
  });

  const parsed = openMeteoAirQualitySchema.safeParse(res.data);
  if (!parsed.success) {
    throw new ServiceError(
      "INVALID_RESPONSE",
      "Air quality provider returned unexpected data",
      502,
      false
    );
  }
  const d = parsed.data;
  const offset = d.utc_offset_seconds ?? 0;
  const hourly: AirQualityHourly[] = (d.hourly?.time ?? []).map((time, i) => ({
    time,
    utcMs: parseProviderLocalTimeToUtcMs(time, offset),
    europeanAqi: pickAt(d.hourly?.european_aqi, i),
    usAqi: pickAt(d.hourly?.us_aqi, i),
    pm2_5: pickAt(d.hourly?.pm2_5, i),
    pm10: pickAt(d.hourly?.pm10, i),
    carbonMonoxide: pickAt(d.hourly?.carbon_monoxide, i),
    nitrogenDioxide: pickAt(d.hourly?.nitrogen_dioxide, i),
    sulphurDioxide: pickAt(d.hourly?.sulphur_dioxide, i),
    ozone: pickAt(d.hourly?.ozone, i),
  }));

  return {
    location: {
      latitude: d.latitude,
      longitude: d.longitude,
      timezone: d.timezone,
      elevation: d.elevation ?? null,
    },
    current: {
      time: d.current?.time ?? hourly[0]?.time ?? res.fetchedAt,
      europeanAqi: d.current?.european_aqi ?? null,
      usAqi: d.current?.us_aqi ?? null,
      pm2_5: d.current?.pm2_5 ?? null,
      pm10: d.current?.pm10 ?? null,
      carbonMonoxide: d.current?.carbon_monoxide ?? null,
      nitrogenDioxide: d.current?.nitrogen_dioxide ?? null,
      sulphurDioxide: d.current?.sulphur_dioxide ?? null,
      ozone: d.current?.ozone ?? null,
    },
    hourly,
    source: {
      provider: "open-meteo-air-quality",
      endpoint,
      modelTime: d.current?.time ?? null,
      fetchedAt: res.fetchedAt,
      cacheStatus: res.cacheStatus,
      ageSeconds: res.ageSeconds,
    },
  };
}
