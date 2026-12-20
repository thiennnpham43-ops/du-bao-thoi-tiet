export type Locale = "vi" | "en";

export type ThemePreference = "dark" | "light" | "system";

export type TempUnit = "c" | "f";
export type WindUnit = "kmh" | "ms" | "mph";
export type PrecipUnit = "mm" | "in";
export type PressureUnit = "hpa" | "inhg";
export type VisibilityUnit = "km" | "mi";

export type AnimationMode = "full" | "reduced" | "off";

/**
 * Legacy user preference kept for backward-compatible localStorage hydration.
 * Normal runtime quality is driven automatically by MaxAutoGraphicsController.
 */
export type GraphicsQuality = "auto" | "ultra" | "high" | "balanced" | "eco";

export type InternalGraphicsProfile =
  | "MAXIMUM"
  | "HIGH"
  | "BALANCED"
  | "LOW-POWER"
  | "FALLBACK";

export type WeatherSceneState =
  | "clear"
  | "mostly_clear"
  | "cloudy"
  | "overcast"
  | "fog"
  | "drizzle"
  | "rain"
  | "heavy_rain"
  | "snow"
  | "thunderstorm";

export type DayPhase =
  | "dawn"
  | "morning"
  | "noon"
  | "afternoon"
  | "sunset"
  | "dusk"
  | "night";

export type PrecipitationEvidenceSemantic =
  | "model-derived-current"
  | "backward-looking-accumulation"
  | "observation"
  | "forecast-preview"
  | "unknown";

export type EvidenceFreshness = "fresh" | "stale" | "unavailable";

export type CurrentPrecipitationEvidence = {
  validTime: string;
  validUtcMs: number | null;
  intervalSeconds: number | null;
  precipitationMm: number | null;
  rainMm: number | null;
  showersMm: number | null;
  snowfallCm: number | null;
  weatherCode: number | null;
  source: string;
  fetchedAt: string;
  semantic: PrecipitationEvidenceSemantic;
  freshness: EvidenceFreshness;
  /** Documents whether interval is native or interpolated from hourly NWP grid */
  temporalResolutionNote: string;
  /** Actual snapped model grid cell returned by upstream provider */
  gridCell: {
    latitude: number;
    longitude: number;
    elevation: number | null;
  };
};

export type RainVisualParameters = {
  intensity: number; // 0..1 calibrated rain strength
  density: number; // 0..1 active droplet ratio
  fallVelocity: number; // world units / second base downward speed
  windInfluence: number; // 0..1 slant & horizontal drift multiplier
  streakLength: number; // world units base streak length
  nearLayerOpacity: number; // 0..1 foreground near-camera rain
  farLayerOpacity: number; // 0..1 background rain sheet
  splashStrength: number; // 0..1 UI glass/surface interaction strength
  cloudDarkening: number; // 0..1 overcast sky/cloud darkening
  atmosphericContrast: number; // 0..1 atmospheric haze contrast
};

export type LocationRef = {
  id: string;
  name: string;
  admin1?: string;
  country?: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
  timezone: string;
  elevation?: number | null;
  population?: number | null;
};

export type CurrentWeather = {
  time: string;
  intervalSeconds: number | null;
  temperature: number | null;
  feelsLike: number | null;
  humidity: number | null;
  isDay: boolean | null;
  precipitation: number | null;
  rain: number | null;
  showers: number | null;
  snowfall: number | null;
  weatherCode: number | null;
  cloudCover: number | null;
  pressureMsl: number | null;
  surfacePressure: number | null;
  windSpeed: number | null;
  windDirection: number | null;
  windGusts: number | null;
  dewPoint: number | null;
  visibility: number | null;
  uvIndex: number | null;
  precipitationEvidence: CurrentPrecipitationEvidence;
};

export type HourlyForecast = {
  time: string;
  utcMs: number;
  temperature: number | null;
  feelsLike: number | null;
  precipitationProbability: number | null;
  precipitation: number | null;
  rain: number | null;
  showers: number | null;
  snowfall: number | null;
  humidity: number | null;
  dewPoint: number | null;
  cloudCover: number | null;
  cloudCoverLow: number | null;
  cloudCoverMid: number | null;
  cloudCoverHigh: number | null;
  pressureMsl: number | null;
  visibility: number | null;
  uvIndex: number | null;
  windSpeed: number | null;
  windDirection: number | null;
  windGusts: number | null;
  weatherCode: number | null;
  isDay: boolean | null;
};

export type DailyForecast = {
  date: string;
  weatherCode: number | null;
  tempMax: number | null;
  tempMin: number | null;
  feelsLikeMax: number | null;
  feelsLikeMin: number | null;
  sunrise: string | null;
  sunset: string | null;
  daylightDuration: number | null;
  sunshineDuration: number | null;
  uvIndexMax: number | null;
  precipitationSum: number | null;
  rainSum: number | null;
  showersSum: number | null;
  snowfallSum: number | null;
  precipitationProbabilityMax: number | null;
  windSpeedMax: number | null;
  windGustsMax: number | null;
  windDirectionDominant: number | null;
};

export type WeatherSnapshot = {
  location: {
    name: string;
    admin1?: string;
    country?: string;
    countryCode?: string;
    latitude: number;
    longitude: number;
    requestedLatitude?: number;
    requestedLongitude?: number;
    timezone: string;
    timezoneAbbreviation: string;
    utcOffsetSeconds: number;
    elevation: number | null;
  };
  current: CurrentWeather;
  hourly: HourlyForecast[];
  daily: DailyForecast[];
  source: {
    provider: "open-meteo";
    endpoint: string;
    modelName: string;
    modelTime: string | null;
    intervalSeconds: number | null;
    generationTimeMs: number | null;
    fetchedAt: string;
    cacheStatus: "live" | "cache" | "stale";
    ageSeconds: number;
    freshness: EvidenceFreshness;
    temporalResolutionNote: string;
  };
};

export type AirQualityCurrent = {
  time: string;
  europeanAqi: number | null;
  usAqi: number | null;
  pm2_5: number | null;
  pm10: number | null;
  carbonMonoxide: number | null;
  nitrogenDioxide: number | null;
  sulphurDioxide: number | null;
  ozone: number | null;
};

export type AirQualityHourly = {
  time: string;
  utcMs: number;
  europeanAqi: number | null;
  usAqi: number | null;
  pm2_5: number | null;
  pm10: number | null;
  carbonMonoxide: number | null;
  nitrogenDioxide: number | null;
  sulphurDioxide: number | null;
  ozone: number | null;
};

export type AirQualitySnapshot = {
  location: {
    latitude: number;
    longitude: number;
    timezone: string;
    elevation: number | null;
  };
  current: AirQualityCurrent;
  hourly: AirQualityHourly[];
  source: {
    provider: "open-meteo-air-quality";
    endpoint: string;
    modelTime: string | null;
    fetchedAt: string;
    cacheStatus: "live" | "cache" | "stale";
    ageSeconds: number;
  };
};

export type HistoricalDay = {
  date: string;
  weatherCode: number | null;
  tempMax: number | null;
  tempMin: number | null;
  tempMean: number | null;
  precipitationSum: number | null;
  humidityMean: number | null;
  windSpeedMax: number | null;
};

export type HistoricalSnapshot = {
  location: {
    latitude: number;
    longitude: number;
    timezone: string;
    elevation: number | null;
  };
  range: {
    startDate: string;
    endDate: string;
  };
  dataType: "reanalysis";
  datasetLabel: "ERA5 Reanalysis (Open-Meteo Archive)";
  daily: HistoricalDay[];
  source: {
    provider: "open-meteo-archive";
    endpoint: string;
    fetchedAt: string;
    cacheStatus: "live" | "cache" | "stale";
    ageSeconds: number;
  };
};

export type RadarFrame = {
  time: number;
  path: string;
};

export type RadarManifest = {
  host: string;
  generated: number;
  past: RadarFrame[];
  source: {
    provider: "rainviewer";
    fetchedAt: string;
    attribution: string;
    usageNotice: string;
    discontinuedNotice: string;
    pointDetectionSupported: false;
  };
};

export type InsightCategory = "weather" | "outdoor" | "environment" | "sky";
export type InsightSeverity = "info" | "notice" | "warning";

export type WeatherInsight = {
  id: string;
  category: InsightCategory;
  severity: InsightSeverity;
  title: string;
  description: string;
  affectedPeriod?: string;
  sourceVariables: string[];
  generatedAt: string;
  ruleId: string;
  ruleExplanation: string;
  validUntil?: string;
};

export type OutdoorScoreBreakdown = {
  score: number | null;
  dataCompleteness: number; // 0..100
  status: "good" | "fair" | "caution" | "poor" | "insufficient";
  components: Array<{
    key: "rain" | "thermal" | "wind" | "uv" | "air";
    weight: number;
    adjustedWeight: number | null;
    penalty: number | null;
    rawValue: string | null;
    reason: string;
  }>;
  disclaimer: string;
};

export type AlertThresholds = {
  rainProbability: number; // %
  highTemperatureC: number; // °C
  uvIndex: number;
  usAqi: number;
  windGustKmh: number;
};

export type WidgetId =
  | "conditions"
  | "hourly"
  | "intelligence"
  | "daily"
  | "environment_sky";

export type UnitSettings = {
  temp: TempUnit;
  wind: WindUnit;
  precip: PrecipUnit;
  pressure: PressureUnit;
  visibility: VisibilityUnit;
};

export type ApiErrorCode =
  | "INVALID_PARAMS"
  | "RATE_LIMITED"
  | "UPSTREAM_TIMEOUT"
  | "UPSTREAM_ERROR"
  | "INVALID_RESPONSE"
  | "UNAVAILABLE";

export type ApiErrorBody = {
  error: {
    code: ApiErrorCode;
    message: string;
    retryable: boolean;
  };
};
