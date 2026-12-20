import type { AlertThresholds, LocationRef, WidgetId } from "@/types/weather";

export const APP_CONFIG = {
  name: "ATMOS",
  version: "1.0.0",
  defaultLocation: {
    id: "mau-a-yb",
    name: "Mậu A",
    admin1: "Huyện Văn Yên, Yên Bái",
    country: "Việt Nam",
    countryCode: "VN",
    latitude: 21.8771,
    longitude: 104.6903,
    timezone: "Asia/Ho_Chi_Minh",
    elevation: 52,
  } satisfies LocationRef,
  presetCities: [
    {
      id: "mau-a-yb",
      name: "Mậu A",
      admin1: "Huyện Văn Yên, Yên Bái",
      country: "Việt Nam",
      countryCode: "VN",
      latitude: 21.8771,
      longitude: 104.6903,
      timezone: "Asia/Ho_Chi_Minh",
      elevation: 52,
    },
    {
      id: "yen-bai-vn",
      name: "TP. Yên Bái",
      admin1: "Yên Bái",
      country: "Việt Nam",
      countryCode: "VN",
      latitude: 21.7229,
      longitude: 104.9113,
      timezone: "Asia/Bangkok",
      elevation: 45,
    },
    {
      id: "sapa-vn",
      name: "Sa Pa",
      admin1: "Lào Cai",
      country: "Việt Nam",
      countryCode: "VN",
      latitude: 22.3364,
      longitude: 103.8438,
      timezone: "Asia/Bangkok",
    },
    {
      id: "hanoi-vn",
      name: "Hà Nội",
      admin1: "Hà Nội",
      country: "Việt Nam",
      countryCode: "VN",
      latitude: 21.0245,
      longitude: 105.8412,
      timezone: "Asia/Bangkok",
    },
    {
      id: "hcmc-vn",
      name: "TP. Hồ Chí Minh",
      admin1: "Hồ Chí Minh",
      country: "Việt Nam",
      countryCode: "VN",
      latitude: 10.8231,
      longitude: 106.6297,
      timezone: "Asia/Ho_Chi_Minh",
    },
    {
      id: "danang-vn",
      name: "Đà Nẵng",
      admin1: "Đà Nẵng",
      country: "Việt Nam",
      countryCode: "VN",
      latitude: 16.0544,
      longitude: 108.2022,
      timezone: "Asia/Ho_Chi_Minh",
    },
    {
      id: "dalat-vn",
      name: "Đà Lạt",
      admin1: "Lâm Đồng",
      country: "Việt Nam",
      countryCode: "VN",
      latitude: 11.9404,
      longitude: 108.4583,
      timezone: "Asia/Ho_Chi_Minh",
    },
    {
      id: "tokyo-jp",
      name: "Tokyo",
      admin1: "Tokyo",
      country: "Nhật Bản",
      countryCode: "JP",
      latitude: 35.6762,
      longitude: 139.6503,
      timezone: "Asia/Tokyo",
    },
  ] satisfies LocationRef[],
  globeReferenceCities: [
    { id: "mau-a-yb", name: "Mậu A", country: "VN", latitude: 21.8771, longitude: 104.6903, timezone: "Asia/Ho_Chi_Minh" },
    { id: "hcmc-vn", name: "TP.HCM", country: "VN", latitude: 10.8231, longitude: 106.6297, timezone: "Asia/Ho_Chi_Minh" },
    { id: "danang-vn", name: "Đà Nẵng", country: "VN", latitude: 16.0544, longitude: 108.2022, timezone: "Asia/Ho_Chi_Minh" },
    { id: "singapore-sg", name: "Singapore", country: "SG", latitude: 1.3521, longitude: 103.8198, timezone: "Asia/Singapore" },
    { id: "tokyo-jp", name: "Tokyo", country: "JP", latitude: 35.6762, longitude: 139.6503, timezone: "Asia/Tokyo" },
    { id: "seoul-kr", name: "Seoul", country: "KR", latitude: 37.5665, longitude: 126.978, timezone: "Asia/Seoul" },
    { id: "sydney-au", name: "Sydney", country: "AU", latitude: -33.8688, longitude: 151.2093, timezone: "Australia/Sydney" },
    { id: "dubai-ae", name: "Dubai", country: "AE", latitude: 25.2048, longitude: 55.2708, timezone: "Asia/Dubai" },
    { id: "paris-fr", name: "Paris", country: "FR", latitude: 48.8566, longitude: 2.3522, timezone: "Europe/Paris" },
    { id: "london-gb", name: "London", country: "GB", latitude: 51.5072, longitude: -0.1276, timezone: "Europe/London" },
    { id: "newyork-us", name: "New York", country: "US", latitude: 40.7128, longitude: -74.006, timezone: "America/New_York" },
    { id: "sanfrancisco-us", name: "San Francisco", country: "US", latitude: 37.7749, longitude: -122.4194, timezone: "America/Los_Angeles" },
    { id: "saopaulo-br", name: "São Paulo", country: "BR", latitude: -23.5505, longitude: -46.6333, timezone: "America/Sao_Paulo" },
    { id: "capetown-za", name: "Cape Town", country: "ZA", latitude: -33.9249, longitude: 18.4241, timezone: "Africa/Johannesburg" },
  ] satisfies LocationRef[],
  regionalValleyStations: [
    { id: "mau-a-yb", name: "Mậu A", admin1: "Văn Yên, Yên Bái", country: "Việt Nam", latitude: 21.8771, longitude: 104.6903, timezone: "Asia/Ho_Chi_Minh", elevation: 52 },
    { id: "yen-bai-vn", name: "TP. Yên Bái", admin1: "Yên Bái", country: "Việt Nam", latitude: 21.7229, longitude: 104.9113, timezone: "Asia/Bangkok", elevation: 45 },
    { id: "nghia-lo-vn", name: "Nghĩa Lộ", admin1: "Yên Bái", country: "Việt Nam", latitude: 21.6, longitude: 104.5167, timezone: "Asia/Ho_Chi_Minh", elevation: 260 },
    { id: "lao-cai-vn", name: "Lào Cai", admin1: "Lào Cai", country: "Việt Nam", latitude: 22.4856, longitude: 103.9707, timezone: "Asia/Bangkok", elevation: 86 },
    { id: "sapa-vn", name: "Sa Pa", admin1: "Lào Cai", country: "Việt Nam", latitude: 22.3364, longitude: 103.8438, timezone: "Asia/Bangkok", elevation: 1500 },
    { id: "hanoi-vn", name: "Hà Nội", admin1: "Hà Nội", country: "Việt Nam", latitude: 21.0245, longitude: 105.8412, timezone: "Asia/Bangkok", elevation: 10 },
  ] satisfies LocationRef[],
  defaultWidgetOrder: [
    "conditions",
    "hourly",
    "intelligence",
    "daily",
    "environment_sky",
  ] satisfies WidgetId[],
  defaultThresholds: {
    rainProbability: 60,
    highTemperatureC: 35,
    uvIndex: 7,
    usAqi: 100,
    windGustKmh: 45,
  } satisfies AlertThresholds,
  outdoorWeights: {
    rain: 0.3,
    thermal: 0.2,
    wind: 0.15,
    uv: 0.15,
    air: 0.2,
  },
  cacheTtlMs: {
    geocoding: 24 * 60 * 60 * 1000,
    weather: 8 * 60 * 1000,
    airQuality: 20 * 60 * 1000,
    history: 12 * 60 * 60 * 1000,
    radar: 5 * 60 * 1000,
  },
  endpoints: {
    forecast:
      process.env.OPEN_METEO_FORECAST_URL ||
      "https://api.open-meteo.com/v1/forecast",
    airQuality:
      process.env.OPEN_METEO_AIR_QUALITY_URL ||
      "https://air-quality-api.open-meteo.com/v1/air-quality",
    geocoding:
      process.env.OPEN_METEO_GEOCODING_URL ||
      "https://geocoding-api.open-meteo.com/v1/search",
    archive:
      process.env.OPEN_METEO_ARCHIVE_URL ||
      "https://archive-api.open-meteo.com/v1/archive",
    ensemble:
      process.env.OPEN_METEO_ENSEMBLE_URL ||
      "https://ensemble-api.open-meteo.com/v1/ensemble",
    radar:
      process.env.RAINVIEWER_MAPS_URL ||
      "https://api.rainviewer.com/public/weather-maps.json",
  },
  limits: {
    maxForecastDays: 16,
    maxHistoryDays: 180,
    maxCompareCities: 4,
    maxSavedLocations: 12,
    requestTimeoutMs: 9000,
    maxRetries: 2,
    rateLimitPerMinute: 90,
  },
  freshness: {
    /** Max age (seconds) for current model-derived precipitation evidence to remain fresh */
    currentMaxAgeSeconds: 45 * 60,
    /** Max age (seconds) before weather insights mark data as stale */
    insightStaleThresholdSeconds: 90 * 60,
    /** Stability controller expiry for rain state without fresh confirmation */
    rainEvidenceExpiryMs: 45 * 60 * 1000,
  },
  graphicsPolicy: {
    /** Rolling window size (frames) before evaluating degradation/upgrade */
    rollingWindowFrames: 60,
    /** Minimum frames needed before first adaptive downgrade */
    minSamplesForChange: 30,
    /** Cooldown between automatic profile transitions to prevent oscillation */
    transitionCooldownMs: 6500,
    /** Sustained avg frame time above this downgrades one ladder step */
    downgradeFrameMs: 28,
    /** Sustained avg frame time below this upgrades one ladder step */
    upgradeFrameMs: 14.5,
    /** Minimum consecutive recovery windows required before stepping quality back up */
    upgradeConfirmWindows: 2,
    /** Single-frame spike ceiling ignored in rolling avg */
    maxSingleSampleMs: 250,
    /** Ladder from highest quality down to 2D fallback */
    profileLadder: [
      "MAXIMUM",
      "HIGH",
      "BALANCED",
      "LOW-POWER",
      "FALLBACK",
    ] as const,
  },
} as const;
