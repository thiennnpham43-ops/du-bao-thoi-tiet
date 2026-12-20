import { z } from "zod";
import { APP_CONFIG } from "@/config/app";

export const coordQuerySchema = z.object({
  lat: z.coerce.number().finite().min(-90).max(90),
  lon: z.coerce.number().finite().min(-180).max(180),
  name: z.string().trim().min(1).max(120).optional(),
  country: z.string().trim().max(80).optional(),
  admin1: z.string().trim().max(80).optional(),
  days: z.coerce
    .number()
    .int()
    .min(1)
    .max(APP_CONFIG.limits.maxForecastDays)
    .optional(),
});

export const geocodingQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
  lang: z.enum(["vi", "en"]).default("vi"),
  count: z.coerce.number().int().min(1).max(10).default(7),
});

export const historyQuerySchema = z
  .object({
    lat: z.coerce.number().finite().min(-90).max(90),
    lon: z.coerce.number().finite().min(-180).max(180),
    start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .refine(
    (v) => {
      const s = Date.parse(v.start);
      const e = Date.parse(v.end);
      if (Number.isNaN(s) || Number.isNaN(e) || s > e) return false;
      const diffDays = (e - s) / (24 * 60 * 60 * 1000);
      return diffDays <= APP_CONFIG.limits.maxHistoryDays;
    },
    {
      message: `Date range must be valid and at most ${APP_CONFIG.limits.maxHistoryDays} days`,
    }
  );

export const openMeteoForecastSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  generationtime_ms: z.number().optional(),
  utc_offset_seconds: z.number().default(0),
  timezone: z.string().default("UTC"),
  timezone_abbreviation: z.string().default("UTC"),
  elevation: z.number().nullable().optional(),
  current: z
    .object({
      time: z.string(),
      interval: z.number().int().positive().nullable().optional(),
      temperature_2m: z.number().nullable().optional(),
      relative_humidity_2m: z.number().nullable().optional(),
      apparent_temperature: z.number().nullable().optional(),
      is_day: z.number().nullable().optional(),
      precipitation: z.number().nullable().optional(),
      rain: z.number().nullable().optional(),
      showers: z.number().nullable().optional(),
      snowfall: z.number().nullable().optional(),
      weather_code: z.number().nullable().optional(),
      cloud_cover: z.number().nullable().optional(),
      pressure_msl: z.number().nullable().optional(),
      surface_pressure: z.number().nullable().optional(),
      wind_speed_10m: z.number().nullable().optional(),
      wind_direction_10m: z.number().nullable().optional(),
      wind_gusts_10m: z.number().nullable().optional(),
    })
    .optional(),
  hourly: z
    .object({
      time: z.array(z.string()),
      temperature_2m: z.array(z.number().nullable()).optional(),
      apparent_temperature: z.array(z.number().nullable()).optional(),
      precipitation_probability: z.array(z.number().nullable()).optional(),
      precipitation: z.array(z.number().nullable()).optional(),
      rain: z.array(z.number().nullable()).optional(),
      showers: z.array(z.number().nullable()).optional(),
      snowfall: z.array(z.number().nullable()).optional(),
      relative_humidity_2m: z.array(z.number().nullable()).optional(),
      dew_point_2m: z.array(z.number().nullable()).optional(),
      cloud_cover: z.array(z.number().nullable()).optional(),
      cloud_cover_low: z.array(z.number().nullable()).optional(),
      cloud_cover_mid: z.array(z.number().nullable()).optional(),
      cloud_cover_high: z.array(z.number().nullable()).optional(),
      pressure_msl: z.array(z.number().nullable()).optional(),
      visibility: z.array(z.number().nullable()).optional(),
      uv_index: z.array(z.number().nullable()).optional(),
      wind_speed_10m: z.array(z.number().nullable()).optional(),
      wind_direction_10m: z.array(z.number().nullable()).optional(),
      wind_gusts_10m: z.array(z.number().nullable()).optional(),
      weather_code: z.array(z.number().nullable()).optional(),
      is_day: z.array(z.number().nullable()).optional(),
    })
    .optional(),
  daily: z
    .object({
      time: z.array(z.string()),
      weather_code: z.array(z.number().nullable()).optional(),
      temperature_2m_max: z.array(z.number().nullable()).optional(),
      temperature_2m_min: z.array(z.number().nullable()).optional(),
      apparent_temperature_max: z.array(z.number().nullable()).optional(),
      apparent_temperature_min: z.array(z.number().nullable()).optional(),
      sunrise: z.array(z.string().nullable()).optional(),
      sunset: z.array(z.string().nullable()).optional(),
      daylight_duration: z.array(z.number().nullable()).optional(),
      sunshine_duration: z.array(z.number().nullable()).optional(),
      uv_index_max: z.array(z.number().nullable()).optional(),
      precipitation_sum: z.array(z.number().nullable()).optional(),
      rain_sum: z.array(z.number().nullable()).optional(),
      showers_sum: z.array(z.number().nullable()).optional(),
      snowfall_sum: z.array(z.number().nullable()).optional(),
      precipitation_probability_max: z.array(z.number().nullable()).optional(),
      wind_speed_10m_max: z.array(z.number().nullable()).optional(),
      wind_gusts_10m_max: z.array(z.number().nullable()).optional(),
      wind_direction_10m_dominant: z.array(z.number().nullable()).optional(),
    })
    .optional(),
});

export const openMeteoAirQualitySchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().default("UTC"),
  utc_offset_seconds: z.number().default(0),
  elevation: z.number().nullable().optional(),
  current: z
    .object({
      time: z.string(),
      european_aqi: z.number().nullable().optional(),
      us_aqi: z.number().nullable().optional(),
      pm10: z.number().nullable().optional(),
      pm2_5: z.number().nullable().optional(),
      carbon_monoxide: z.number().nullable().optional(),
      nitrogen_dioxide: z.number().nullable().optional(),
      sulphur_dioxide: z.number().nullable().optional(),
      ozone: z.number().nullable().optional(),
    })
    .optional(),
  hourly: z
    .object({
      time: z.array(z.string()),
      european_aqi: z.array(z.number().nullable()).optional(),
      us_aqi: z.array(z.number().nullable()).optional(),
      pm10: z.array(z.number().nullable()).optional(),
      pm2_5: z.array(z.number().nullable()).optional(),
      carbon_monoxide: z.array(z.number().nullable()).optional(),
      nitrogen_dioxide: z.array(z.number().nullable()).optional(),
      sulphur_dioxide: z.array(z.number().nullable()).optional(),
      ozone: z.array(z.number().nullable()).optional(),
    })
    .optional(),
});

export const openMeteoGeocodingSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.number(),
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        elevation: z.number().nullable().optional(),
        country_code: z.string().optional(),
        country: z.string().optional(),
        admin1: z.string().optional(),
        timezone: z.string().optional(),
        population: z.number().nullable().optional(),
      })
    )
    .optional(),
});

export const openMeteoArchiveSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().default("UTC"),
  elevation: z.number().nullable().optional(),
  daily: z
    .object({
      time: z.array(z.string()),
      weather_code: z.array(z.number().nullable()).optional(),
      temperature_2m_max: z.array(z.number().nullable()).optional(),
      temperature_2m_min: z.array(z.number().nullable()).optional(),
      temperature_2m_mean: z.array(z.number().nullable()).optional(),
      precipitation_sum: z.array(z.number().nullable()).optional(),
      relative_humidity_2m_mean: z.array(z.number().nullable()).optional(),
      wind_speed_10m_max: z.array(z.number().nullable()).optional(),
    })
    .optional(),
});

export const rainViewerSchema = z.object({
  generated: z.number(),
  host: z.string().url(),
  radar: z
    .object({
      past: z
        .array(z.object({ time: z.number(), path: z.string() }))
        .default([]),
    })
    .default({ past: [] }),
});
