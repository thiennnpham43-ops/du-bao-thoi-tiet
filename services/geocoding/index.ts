import { APP_CONFIG } from "@/config/app";
import { openMeteoGeocodingSchema } from "@/lib/validation/schemas";
import {
  buildCacheKey,
  cachedFetch,
  fetchJsonWithRetry,
  ServiceError,
} from "@/services/data-cache";
import type { LocationRef } from "@/types/weather";

export async function searchLocations(params: {
  query: string;
  lang: "vi" | "en";
  count: number;
}): Promise<LocationRef[]> {
  const normalizedQ = params.query.trim().toLowerCase();
  const key = buildCacheKey({
    provider: "om-geo",
    extra: `${params.lang}:${params.count}:${normalizedQ}`,
  });

  const url = new URL(APP_CONFIG.endpoints.geocoding);
  url.searchParams.set("name", params.query.trim());
  url.searchParams.set("count", String(params.count));
  url.searchParams.set("language", params.lang);
  url.searchParams.set("format", "json");

  const res = await cachedFetch({
    key,
    ttlMs: APP_CONFIG.cacheTtlMs.geocoding,
    fetcher: () => fetchJsonWithRetry(url.toString()),
  });

  const parsed = openMeteoGeocodingSchema.safeParse(res.data);
  if (!parsed.success) {
    throw new ServiceError(
      "INVALID_RESPONSE",
      "Geocoding provider returned unexpected data",
      502,
      false
    );
  }

  return (parsed.data.results ?? []).map((item) => ({
    id: `om-${item.id}`,
    name: item.name,
    admin1: item.admin1,
    country: item.country,
    countryCode: item.country_code,
    latitude: item.latitude,
    longitude: item.longitude,
    timezone: item.timezone ?? "UTC",
    elevation: item.elevation ?? null,
    population: item.population ?? null,
  }));
}
