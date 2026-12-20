"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import type { EnsembleSnapshot } from "@/services/ensemble-provider";
import type { MultiModelComparison } from "@/services/models-provider";
import type {
  AirQualitySnapshot,
  HistoricalSnapshot,
  Locale,
  LocationRef,
  RadarManifest,
  WeatherSnapshot,
} from "@/types/weather";

async function fetchApiJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch {
      // keep fallback message
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export function buildWeatherUrl(loc: LocationRef, days = 16): string {
  const sp = new URLSearchParams({
    lat: loc.latitude.toFixed(4),
    lon: loc.longitude.toFixed(4),
    name: loc.name,
    days: String(days),
  });
  if (loc.country) sp.set("country", loc.country);
  if (loc.admin1) sp.set("admin1", loc.admin1);
  return `/api/weather?${sp.toString()}`;
}

export function useWeatherQuery(loc: LocationRef | null, days = 16) {
  return useQuery<WeatherSnapshot>({
    queryKey: [
      "weather",
      loc ? Number(loc.latitude.toFixed(3)) : null,
      loc ? Number(loc.longitude.toFixed(3)) : null,
      loc?.name ?? "",
      days,
    ],
    queryFn: ({ signal }) => {
      if (!loc) throw new Error("Missing location");
      return fetchApiJson<WeatherSnapshot>(buildWeatherUrl(loc, days), signal);
    },
    enabled: Boolean(loc),
    staleTime: 6 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: 1,
  });
}

export function useAirQualityQuery(loc: LocationRef | null) {
  return useQuery<AirQualitySnapshot>({
    queryKey: [
      "air-quality",
      loc ? Number(loc.latitude.toFixed(3)) : null,
      loc ? Number(loc.longitude.toFixed(3)) : null,
    ],
    queryFn: ({ signal }) => {
      if (!loc) throw new Error("Missing location");
      return fetchApiJson<AirQualitySnapshot>(
        `/api/air-quality?lat=${loc.latitude.toFixed(4)}&lon=${loc.longitude.toFixed(4)}`,
        signal
      );
    },
    enabled: Boolean(loc),
    staleTime: 15 * 60 * 1000,
    gcTime: 45 * 60 * 1000,
    retry: 1,
  });
}

export function useGeocodingQuery(query: string, lang: Locale) {
  const trimmed = query.trim();
  return useQuery<{ results: LocationRef[] }>({
    queryKey: ["geocoding", lang, trimmed.toLowerCase()],
    queryFn: ({ signal }) =>
      fetchApiJson<{ results: LocationRef[] }>(
        `/api/geocoding?q=${encodeURIComponent(trimmed)}&lang=${lang}&count=7`,
        signal
      ),
    enabled: trimmed.length >= 2,
    staleTime: 24 * 60 * 60 * 1000,
    retry: 1,
  });
}

export function useHistoryQuery(
  loc: LocationRef | null,
  startDate: string,
  endDate: string
) {
  return useQuery<HistoricalSnapshot>({
    queryKey: [
      "history",
      loc ? Number(loc.latitude.toFixed(3)) : null,
      loc ? Number(loc.longitude.toFixed(3)) : null,
      startDate,
      endDate,
    ],
    queryFn: ({ signal }) => {
      if (!loc) throw new Error("Missing location");
      return fetchApiJson<HistoricalSnapshot>(
        `/api/history?lat=${loc.latitude.toFixed(4)}&lon=${loc.longitude.toFixed(4)}&start=${startDate}&end=${endDate}`,
        signal
      );
    },
    enabled: Boolean(loc && startDate && endDate),
    staleTime: 6 * 60 * 60 * 1000,
    retry: 1,
  });
}

export function useRadarQuery() {
  return useQuery<RadarManifest>({
    queryKey: ["radar-manifest"],
    queryFn: ({ signal }) => fetchApiJson<RadarManifest>("/api/radar", signal),
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
    retry: 1,
  });
}

export function useMultiCityWeather(locations: LocationRef[], days = 3) {
  return useQueries({
    queries: locations.map((loc) => ({
      queryKey: [
        "weather",
        Number(loc.latitude.toFixed(3)),
        Number(loc.longitude.toFixed(3)),
        loc.name,
        days,
      ],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchApiJson<WeatherSnapshot>(buildWeatherUrl(loc, days), signal),
      staleTime: 8 * 60 * 1000,
      retry: 1,
    })),
  });
}

export function useMultiCityAirQuality(locations: LocationRef[]) {
  return useQueries({
    queries: locations.map((loc) => ({
      queryKey: [
        "air-quality",
        Number(loc.latitude.toFixed(3)),
        Number(loc.longitude.toFixed(3)),
      ],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchApiJson<AirQualitySnapshot>(
          `/api/air-quality?lat=${loc.latitude.toFixed(4)}&lon=${loc.longitude.toFixed(4)}`,
          signal
        ),
      staleTime: 15 * 60 * 1000,
      retry: 1,
    })),
  });
}

export function useMultiModelQuery(loc: LocationRef | null, days = 7) {
  return useQuery<MultiModelComparison>({
    queryKey: [
      "multi-model",
      loc ? Number(loc.latitude.toFixed(3)) : null,
      loc ? Number(loc.longitude.toFixed(3)) : null,
      days,
    ],
    queryFn: ({ signal }) => {
      if (!loc) throw new Error("Missing location");
      return fetchApiJson<MultiModelComparison>(
        `/api/models?lat=${loc.latitude.toFixed(4)}&lon=${loc.longitude.toFixed(4)}&days=${days}`,
        signal
      );
    },
    enabled: Boolean(loc),
    staleTime: 8 * 60 * 1000,
    retry: 1,
  });
}

export function useEnsembleQuery(loc: LocationRef | null, days = 10) {
  return useQuery<EnsembleSnapshot>({
    queryKey: [
      "ensemble",
      loc ? Number(loc.latitude.toFixed(3)) : null,
      loc ? Number(loc.longitude.toFixed(3)) : null,
      days,
    ],
    queryFn: ({ signal }) => {
      if (!loc) throw new Error("Missing location");
      return fetchApiJson<EnsembleSnapshot>(
        `/api/ensemble?lat=${loc.latitude.toFixed(4)}&lon=${loc.longitude.toFixed(4)}&days=${days}`,
        signal
      );
    },
    enabled: Boolean(loc),
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
}
