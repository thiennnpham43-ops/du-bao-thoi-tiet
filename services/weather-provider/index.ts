import { APP_CONFIG } from "@/config/app";
import { findCurrentHourIndex } from "@/engines/forecast-engine";
import { parseProviderLocalTimeToUtcMs } from "@/lib/time/timezone";
import {
  openMeteoArchiveSchema,
  openMeteoForecastSchema,
} from "@/lib/validation/schemas";
import {
  buildCacheKey,
  cachedFetch,
  fetchJsonWithRetry,
  ServiceError,
} from "@/services/data-cache";
import type {
  CurrentPrecipitationEvidence,
  DailyForecast,
  EvidenceFreshness,
  HistoricalDay,
  HistoricalSnapshot,
  HourlyForecast,
  PrecipitationEvidenceSemantic,
  WeatherSnapshot,
} from "@/types/weather";

const CURRENT_VARS = [
  "temperature_2m",
  "relative_humidity_2m",
  "apparent_temperature",
  "is_day",
  "precipitation",
  "rain",
  "showers",
  "snowfall",
  "weather_code",
  "cloud_cover",
  "pressure_msl",
  "surface_pressure",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
].join(",");

const HOURLY_VARS = [
  "temperature_2m",
  "apparent_temperature",
  "precipitation_probability",
  "precipitation",
  "rain",
  "showers",
  "snowfall",
  "relative_humidity_2m",
  "dew_point_2m",
  "cloud_cover",
  "cloud_cover_low",
  "cloud_cover_mid",
  "cloud_cover_high",
  "pressure_msl",
  "visibility",
  "uv_index",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "weather_code",
  "is_day",
].join(",");

const DAILY_VARS = [
  "weather_code",
  "temperature_2m_max",
  "temperature_2m_min",
  "apparent_temperature_max",
  "apparent_temperature_min",
  "sunrise",
  "sunset",
  "daylight_duration",
  "sunshine_duration",
  "uv_index_max",
  "precipitation_sum",
  "rain_sum",
  "showers_sum",
  "snowfall_sum",
  "precipitation_probability_max",
  "wind_speed_10m_max",
  "wind_gusts_10m_max",
  "wind_direction_10m_dominant",
].join(",");

function pickAt<T>(arr: Array<T | null> | undefined, i: number): T | null {
  if (!arr || i < 0 || i >= arr.length) return null;
  const val = arr[i];
  return val === undefined ? null : val;
}

function inferTemporalResolutionNote(
  lat: number,
  lon: number,
  intervalSeconds: number | null
): string {
  // Native 15-min NWP models (ICON-D2, HRRR, AROME) cover Central Europe & CONUS;
  // Vietnam / SE Asia uses global NWP models (ECMWF/GFS/ICON) interpolated onto 15-min steps.
  const isNative15MinRegion =
    (lat >= 24 && lat <= 50 && lon >= -126 && lon <= -66) ||
    (lat >= 43 && lat <= 57 && lon >= -2 && lon <= 19);
  if (intervalSeconds === null) {
    return "Open-Meteo best_match (chưa có metadata chu kỳ đo)";
  }
  const mins = Math.round(intervalSeconds / 60);
  if (isNative15MinRegion && intervalSeconds <= 900) {
    return `Open-Meteo best_match · bước ${mins} phút (mô hình khu vực độ phân giải cao, không phải cảm biến mưa tại chỗ)`;
  }
  return `Open-Meteo best_match · bước ${mins} phút (nội suy từ mô hình toàn cầu theo giờ, không phải đo trực tiếp từ trạm mưa)`;
}

export function normalizeOpenMeteoForecast(
  raw: unknown,
  meta: {
    name: string;
    admin1?: string;
    country?: string;
    requestedLatitude?: number;
    requestedLongitude?: number;
    fetchedAt: string;
    cacheStatus: "live" | "cache" | "stale";
    ageSeconds: number;
    endpoint: string;
  }
): WeatherSnapshot {
  const parsed = openMeteoForecastSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ServiceError(
      "INVALID_RESPONSE",
      "Weather provider returned an unexpected response structure",
      502,
      false
    );
  }
  const d = parsed.data;
  const offset = d.utc_offset_seconds ?? 0;

  const hourly: HourlyForecast[] = (d.hourly?.time ?? []).map((time, i) => ({
    time,
    utcMs: parseProviderLocalTimeToUtcMs(time, offset),
    temperature: pickAt(d.hourly?.temperature_2m, i),
    feelsLike: pickAt(d.hourly?.apparent_temperature, i),
    precipitationProbability: pickAt(d.hourly?.precipitation_probability, i),
    precipitation: pickAt(d.hourly?.precipitation, i),
    rain: pickAt(d.hourly?.rain, i),
    showers: pickAt(d.hourly?.showers, i),
    snowfall: pickAt(d.hourly?.snowfall, i),
    humidity: pickAt(d.hourly?.relative_humidity_2m, i),
    dewPoint: pickAt(d.hourly?.dew_point_2m, i),
    cloudCover: pickAt(d.hourly?.cloud_cover, i),
    cloudCoverLow: pickAt(d.hourly?.cloud_cover_low, i),
    cloudCoverMid: pickAt(d.hourly?.cloud_cover_mid, i),
    cloudCoverHigh: pickAt(d.hourly?.cloud_cover_high, i),
    pressureMsl: pickAt(d.hourly?.pressure_msl, i),
    visibility: pickAt(d.hourly?.visibility, i),
    uvIndex: pickAt(d.hourly?.uv_index, i),
    windSpeed: pickAt(d.hourly?.wind_speed_10m, i),
    windDirection: pickAt(d.hourly?.wind_direction_10m, i),
    windGusts: pickAt(d.hourly?.wind_gusts_10m, i),
    weatherCode: pickAt(d.hourly?.weather_code, i),
    isDay:
      pickAt(d.hourly?.is_day, i) !== null
        ? pickAt(d.hourly?.is_day, i) === 1
        : null,
  }));

  const daily: DailyForecast[] = (d.daily?.time ?? []).map((date, i) => ({
    date,
    weatherCode: pickAt(d.daily?.weather_code, i),
    tempMax: pickAt(d.daily?.temperature_2m_max, i),
    tempMin: pickAt(d.daily?.temperature_2m_min, i),
    feelsLikeMax: pickAt(d.daily?.apparent_temperature_max, i),
    feelsLikeMin: pickAt(d.daily?.apparent_temperature_min, i),
    sunrise: pickAt(d.daily?.sunrise, i),
    sunset: pickAt(d.daily?.sunset, i),
    daylightDuration: pickAt(d.daily?.daylight_duration, i),
    sunshineDuration: pickAt(d.daily?.sunshine_duration, i),
    uvIndexMax: pickAt(d.daily?.uv_index_max, i),
    precipitationSum: pickAt(d.daily?.precipitation_sum, i),
    rainSum: pickAt(d.daily?.rain_sum, i),
    showersSum: pickAt(d.daily?.showers_sum, i),
    snowfallSum: pickAt(d.daily?.snowfall_sum, i),
    precipitationProbabilityMax: pickAt(d.daily?.precipitation_probability_max, i),
    windSpeedMax: pickAt(d.daily?.wind_speed_10m_max, i),
    windGustsMax: pickAt(d.daily?.wind_gusts_10m_max, i),
    windDirectionDominant: pickAt(d.daily?.wind_direction_10m_dominant, i),
  }));

  // Pair current weather with matching hourly dew_point, visibility, and uv_index
  const curValidTime = d.current?.time ?? null;
  const curUtcMs = curValidTime
    ? parseProviderLocalTimeToUtcMs(curValidTime, offset)
    : null;
  const curIdx = findCurrentHourIndex(hourly, curUtcMs ?? Date.now());
  const matchingHour = hourly[curIdx];

  const intervalSeconds = d.current?.interval ?? null;
  const precipMm = d.current?.precipitation ?? null;
  const rainMm = d.current?.rain ?? null;
  const showersMm = d.current?.showers ?? null;
  const snowfallCm = d.current?.snowfall ?? null;
  const weatherCode = d.current?.weather_code ?? null;

  const hasCurrentPayload = Boolean(d.current);
  const hasAnyPrecipField =
    precipMm !== null ||
    rainMm !== null ||
    showersMm !== null ||
    snowfallCm !== null ||
    weatherCode !== null;

  const freshness: EvidenceFreshness =
    !hasCurrentPayload || !hasAnyPrecipField
      ? "unavailable"
      : meta.cacheStatus === "stale" ||
        meta.ageSeconds > APP_CONFIG.freshness.currentMaxAgeSeconds
      ? "stale"
      : "fresh";

  const hasAccumulatedPrecip =
    (precipMm !== null && precipMm > 0) ||
    (rainMm !== null && rainMm > 0) ||
    (showersMm !== null && showersMm > 0) ||
    (snowfallCm !== null && snowfallCm > 0);

  const semantic: PrecipitationEvidenceSemantic = !hasCurrentPayload
    ? "unknown"
    : hasAccumulatedPrecip && intervalSeconds !== null
    ? "backward-looking-accumulation"
    : "model-derived-current";

  const temporalResolutionNote = inferTemporalResolutionNote(
    d.latitude,
    d.longitude,
    intervalSeconds
  );

  const precipitationEvidence: CurrentPrecipitationEvidence = {
    validTime: curValidTime ?? matchingHour?.time ?? meta.fetchedAt,
    validUtcMs: curUtcMs,
    intervalSeconds,
    precipitationMm: precipMm,
    rainMm,
    showersMm,
    snowfallCm,
    weatherCode,
    source: "open-meteo:best_match",
    fetchedAt: meta.fetchedAt,
    semantic,
    freshness,
    temporalResolutionNote,
    gridCell: {
      latitude: d.latitude,
      longitude: d.longitude,
      elevation: d.elevation ?? null,
    },
  };

  return {
    location: {
      name: meta.name,
      admin1: meta.admin1,
      country: meta.country,
      latitude: d.latitude,
      longitude: d.longitude,
      requestedLatitude: meta.requestedLatitude,
      requestedLongitude: meta.requestedLongitude,
      timezone: d.timezone,
      timezoneAbbreviation: d.timezone_abbreviation,
      utcOffsetSeconds: offset,
      elevation: d.elevation ?? null,
    },
    current: {
      time: curValidTime ?? matchingHour?.time ?? meta.fetchedAt,
      intervalSeconds,
      temperature: d.current?.temperature_2m ?? null,
      feelsLike: d.current?.apparent_temperature ?? null,
      humidity: d.current?.relative_humidity_2m ?? null,
      isDay:
        d.current?.is_day !== null && d.current?.is_day !== undefined
          ? d.current.is_day === 1
          : matchingHour?.isDay ?? null,
      precipitation: precipMm,
      rain: rainMm,
      showers: showersMm,
      snowfall: snowfallCm,
      weatherCode,
      cloudCover: d.current?.cloud_cover ?? null,
      pressureMsl: d.current?.pressure_msl ?? null,
      surfacePressure: d.current?.surface_pressure ?? null,
      windSpeed: d.current?.wind_speed_10m ?? null,
      windDirection: d.current?.wind_direction_10m ?? null,
      windGusts: d.current?.wind_gusts_10m ?? null,
      dewPoint: matchingHour?.dewPoint ?? null,
      visibility: matchingHour?.visibility ?? null,
      uvIndex: matchingHour?.uvIndex ?? null,
      precipitationEvidence,
    },
    hourly,
    daily,
    source: {
      provider: "open-meteo",
      endpoint: meta.endpoint,
      modelName: "best_match",
      modelTime: curValidTime,
      intervalSeconds,
      generationTimeMs: d.generationtime_ms ?? null,
      fetchedAt: meta.fetchedAt,
      cacheStatus: meta.cacheStatus,
      ageSeconds: meta.ageSeconds,
      freshness,
      temporalResolutionNote,
    },
  };
}

export async function fetchWeatherForecast(params: {
  lat: number;
  lon: number;
  name?: string;
  admin1?: string;
  country?: string;
  days?: number;
}): Promise<WeatherSnapshot> {
  const days = params.days ?? APP_CONFIG.limits.maxForecastDays;
  const endpoint = APP_CONFIG.endpoints.forecast;
  const key = buildCacheKey({
    provider: "om-forecast",
    lat: params.lat,
    lon: params.lon,
    extra: `d${days}`,
  });

  const url = new URL(endpoint);
  url.searchParams.set("latitude", params.lat.toFixed(4));
  url.searchParams.set("longitude", params.lon.toFixed(4));
  url.searchParams.set("current", CURRENT_VARS);
  url.searchParams.set("hourly", HOURLY_VARS);
  url.searchParams.set("daily", DAILY_VARS);
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("forecast_days", String(days));

  const res = await cachedFetch({
    key,
    ttlMs: APP_CONFIG.cacheTtlMs.weather,
    fetcher: () => fetchJsonWithRetry(url.toString()),
  });

  return normalizeOpenMeteoForecast(res.data, {
    name: params.name ?? `${params.lat.toFixed(2)}°, ${params.lon.toFixed(2)}°`,
    admin1: params.admin1,
    country: params.country,
    requestedLatitude: params.lat,
    requestedLongitude: params.lon,
    fetchedAt: res.fetchedAt,
    cacheStatus: res.cacheStatus,
    ageSeconds: res.ageSeconds,
    endpoint,
  });
}

export async function fetchHistoricalWeather(params: {
  lat: number;
  lon: number;
  startDate: string;
  endDate: string;
}): Promise<HistoricalSnapshot> {
  const endpoint = APP_CONFIG.endpoints.archive;
  const key = buildCacheKey({
    provider: "om-archive",
    lat: params.lat,
    lon: params.lon,
    extra: `${params.startDate}_${params.endDate}`,
  });

  const url = new URL(endpoint);
  url.searchParams.set("latitude", params.lat.toFixed(4));
  url.searchParams.set("longitude", params.lon.toFixed(4));
  url.searchParams.set("start_date", params.startDate);
  url.searchParams.set("end_date", params.endDate);
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,relative_humidity_2m_mean,wind_speed_10m_max"
  );
  url.searchParams.set("timezone", "auto");

  const res = await cachedFetch({
    key,
    ttlMs: APP_CONFIG.cacheTtlMs.history,
    fetcher: () => fetchJsonWithRetry(url.toString()),
  });

  const parsed = openMeteoArchiveSchema.safeParse(res.data);
  if (!parsed.success) {
    throw new ServiceError(
      "INVALID_RESPONSE",
      "Historical archive returned unexpected data",
      502,
      false
    );
  }
  const d = parsed.data;
  const daily: HistoricalDay[] = (d.daily?.time ?? []).map((date, i) => ({
    date,
    weatherCode: pickAt(d.daily?.weather_code, i),
    tempMax: pickAt(d.daily?.temperature_2m_max, i),
    tempMin: pickAt(d.daily?.temperature_2m_min, i),
    tempMean: pickAt(d.daily?.temperature_2m_mean, i),
    precipitationSum: pickAt(d.daily?.precipitation_sum, i),
    humidityMean: pickAt(d.daily?.relative_humidity_2m_mean, i),
    windSpeedMax: pickAt(d.daily?.wind_speed_10m_max, i),
  }));

  return {
    location: {
      latitude: d.latitude,
      longitude: d.longitude,
      timezone: d.timezone,
      elevation: d.elevation ?? null,
    },
    range: {
      startDate: params.startDate,
      endDate: params.endDate,
    },
    dataType: "reanalysis",
    datasetLabel: "ERA5 Reanalysis (Open-Meteo Archive)",
    daily,
    source: {
      provider: "open-meteo-archive",
      endpoint,
      fetchedAt: res.fetchedAt,
      cacheStatus: res.cacheStatus,
      ageSeconds: res.ageSeconds,
    },
  };
}
