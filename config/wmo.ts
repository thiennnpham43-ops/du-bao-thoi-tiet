import type { Locale, WeatherSceneState } from "@/types/weather";

export type WmoDescriptor = {
  code: number;
  state: WeatherSceneState;
  label: Record<Locale, string>;
  icon:
    | "sun"
    | "cloud-sun"
    | "cloud"
    | "cloudy"
    | "cloud-fog"
    | "cloud-drizzle"
    | "cloud-rain"
    | "cloud-rain-wind"
    | "snowflake"
    | "cloud-lightning";
  rainIntensity: number; // 0..1
  snowIntensity: number; // 0..1
  fogDensity: number; // 0..1
  cloudDensity: number; // 0..1
  hasLightning: boolean;
};

const WMO_TABLE: Record<number, WmoDescriptor> = {
  0: {
    code: 0,
    state: "clear",
    label: { vi: "Trời quang", en: "Clear sky" },
    icon: "sun",
    rainIntensity: 0,
    snowIntensity: 0,
    fogDensity: 0,
    cloudDensity: 0.08,
    hasLightning: false,
  },
  1: {
    code: 1,
    state: "mostly_clear",
    label: { vi: "Ít mây", en: "Mainly clear" },
    icon: "cloud-sun",
    rainIntensity: 0,
    snowIntensity: 0,
    fogDensity: 0,
    cloudDensity: 0.25,
    hasLightning: false,
  },
  2: {
    code: 2,
    state: "cloudy",
    label: { vi: "Mây rải rác", en: "Partly cloudy" },
    icon: "cloud-sun",
    rainIntensity: 0,
    snowIntensity: 0,
    fogDensity: 0,
    cloudDensity: 0.55,
    hasLightning: false,
  },
  3: {
    code: 3,
    state: "overcast",
    label: { vi: "Nhiều mây âm u", en: "Overcast" },
    icon: "cloudy",
    rainIntensity: 0,
    snowIntensity: 0,
    fogDensity: 0.12,
    cloudDensity: 0.92,
    hasLightning: false,
  },
  45: {
    code: 45,
    state: "fog",
    label: { vi: "Sương mù", en: "Fog" },
    icon: "cloud-fog",
    rainIntensity: 0,
    snowIntensity: 0,
    fogDensity: 0.85,
    cloudDensity: 0.65,
    hasLightning: false,
  },
  48: {
    code: 48,
    state: "fog",
    label: { vi: "Sương mù đóng băng", en: "Depositing rime fog" },
    icon: "cloud-fog",
    rainIntensity: 0,
    snowIntensity: 0.08,
    fogDensity: 0.92,
    cloudDensity: 0.7,
    hasLightning: false,
  },
  51: {
    code: 51,
    state: "drizzle",
    label: { vi: "Mưa phùn nhẹ", en: "Light drizzle" },
    icon: "cloud-drizzle",
    rainIntensity: 0.2,
    snowIntensity: 0,
    fogDensity: 0.2,
    cloudDensity: 0.78,
    hasLightning: false,
  },
  53: {
    code: 53,
    state: "drizzle",
    label: { vi: "Mưa phùn vừa", en: "Moderate drizzle" },
    icon: "cloud-drizzle",
    rainIntensity: 0.3,
    snowIntensity: 0,
    fogDensity: 0.25,
    cloudDensity: 0.82,
    hasLightning: false,
  },
  55: {
    code: 55,
    state: "drizzle",
    label: { vi: "Mưa phùn dày", en: "Dense drizzle" },
    icon: "cloud-drizzle",
    rainIntensity: 0.4,
    snowIntensity: 0,
    fogDensity: 0.32,
    cloudDensity: 0.88,
    hasLightning: false,
  },
  56: {
    code: 56,
    state: "drizzle",
    label: { vi: "Mưa phùn lạnh nhẹ", en: "Light freezing drizzle" },
    icon: "cloud-drizzle",
    rainIntensity: 0.24,
    snowIntensity: 0.1,
    fogDensity: 0.26,
    cloudDensity: 0.82,
    hasLightning: false,
  },
  57: {
    code: 57,
    state: "drizzle",
    label: { vi: "Mưa phùn lạnh dày", en: "Dense freezing drizzle" },
    icon: "cloud-drizzle",
    rainIntensity: 0.38,
    snowIntensity: 0.15,
    fogDensity: 0.34,
    cloudDensity: 0.88,
    hasLightning: false,
  },
  61: {
    code: 61,
    state: "rain",
    label: { vi: "Mưa nhẹ", en: "Slight rain" },
    icon: "cloud-rain",
    rainIntensity: 0.45,
    snowIntensity: 0,
    fogDensity: 0.18,
    cloudDensity: 0.84,
    hasLightning: false,
  },
  63: {
    code: 63,
    state: "rain",
    label: { vi: "Mưa vừa", en: "Moderate rain" },
    icon: "cloud-rain",
    rainIntensity: 0.68,
    snowIntensity: 0,
    fogDensity: 0.25,
    cloudDensity: 0.9,
    hasLightning: false,
  },
  65: {
    code: 65,
    state: "heavy_rain",
    label: { vi: "Mưa to", en: "Heavy rain" },
    icon: "cloud-rain-wind",
    rainIntensity: 0.95,
    snowIntensity: 0,
    fogDensity: 0.35,
    cloudDensity: 0.96,
    hasLightning: false,
  },
  66: {
    code: 66,
    state: "rain",
    label: { vi: "Mưa lạnh nhẹ", en: "Light freezing rain" },
    icon: "cloud-rain",
    rainIntensity: 0.5,
    snowIntensity: 0.18,
    fogDensity: 0.25,
    cloudDensity: 0.88,
    hasLightning: false,
  },
  67: {
    code: 67,
    state: "heavy_rain",
    label: { vi: "Mưa lạnh to", en: "Heavy freezing rain" },
    icon: "cloud-rain-wind",
    rainIntensity: 0.9,
    snowIntensity: 0.24,
    fogDensity: 0.34,
    cloudDensity: 0.95,
    hasLightning: false,
  },
  71: {
    code: 71,
    state: "snow",
    label: { vi: "Tuyết nhẹ", en: "Slight snow" },
    icon: "snowflake",
    rainIntensity: 0,
    snowIntensity: 0.4,
    fogDensity: 0.22,
    cloudDensity: 0.8,
    hasLightning: false,
  },
  73: {
    code: 73,
    state: "snow",
    label: { vi: "Tuyết vừa", en: "Moderate snow" },
    icon: "snowflake",
    rainIntensity: 0,
    snowIntensity: 0.7,
    fogDensity: 0.32,
    cloudDensity: 0.88,
    hasLightning: false,
  },
  75: {
    code: 75,
    state: "snow",
    label: { vi: "Tuyết dày", en: "Heavy snow" },
    icon: "snowflake",
    rainIntensity: 0,
    snowIntensity: 1.0,
    fogDensity: 0.45,
    cloudDensity: 0.95,
    hasLightning: false,
  },
  77: {
    code: 77,
    state: "snow",
    label: { vi: "Mưa tuyết hạt", en: "Snow grains" },
    icon: "snowflake",
    rainIntensity: 0,
    snowIntensity: 0.5,
    fogDensity: 0.25,
    cloudDensity: 0.82,
    hasLightning: false,
  },
  80: {
    code: 80,
    state: "rain",
    label: { vi: "Mưa rào nhẹ", en: "Slight rain showers" },
    icon: "cloud-rain",
    rainIntensity: 0.5,
    snowIntensity: 0,
    fogDensity: 0.16,
    cloudDensity: 0.78,
    hasLightning: false,
  },
  81: {
    code: 81,
    state: "rain",
    label: { vi: "Mưa rào vừa", en: "Moderate rain showers" },
    icon: "cloud-rain",
    rainIntensity: 0.75,
    snowIntensity: 0,
    fogDensity: 0.22,
    cloudDensity: 0.86,
    hasLightning: false,
  },
  82: {
    code: 82,
    state: "heavy_rain",
    label: { vi: "Mưa rào xối xả", en: "Violent rain showers" },
    icon: "cloud-rain-wind",
    rainIntensity: 1.0,
    snowIntensity: 0,
    fogDensity: 0.35,
    cloudDensity: 0.96,
    hasLightning: false,
  },
  85: {
    code: 85,
    state: "snow",
    label: { vi: "Mưa tuyết nhẹ", en: "Slight snow showers" },
    icon: "snowflake",
    rainIntensity: 0,
    snowIntensity: 0.55,
    fogDensity: 0.28,
    cloudDensity: 0.82,
    hasLightning: false,
  },
  86: {
    code: 86,
    state: "snow",
    label: { vi: "Mưa tuyết dày", en: "Heavy snow showers" },
    icon: "snowflake",
    rainIntensity: 0,
    snowIntensity: 0.92,
    fogDensity: 0.42,
    cloudDensity: 0.92,
    hasLightning: false,
  },
  95: {
    code: 95,
    state: "thunderstorm",
    label: { vi: "Dông", en: "Thunderstorm" },
    icon: "cloud-lightning",
    rainIntensity: 0.88,
    snowIntensity: 0,
    fogDensity: 0.3,
    cloudDensity: 0.98,
    hasLightning: true,
  },
  96: {
    code: 96,
    state: "thunderstorm",
    label: { vi: "Dông kèm mưa đá nhẹ", en: "Thunderstorm with slight hail" },
    icon: "cloud-lightning",
    rainIntensity: 0.95,
    snowIntensity: 0.15,
    fogDensity: 0.34,
    cloudDensity: 1.0,
    hasLightning: true,
  },
  99: {
    code: 99,
    state: "thunderstorm",
    label: { vi: "Dông kèm mưa đá mạnh", en: "Thunderstorm with heavy hail" },
    icon: "cloud-lightning",
    rainIntensity: 1.0,
    snowIntensity: 0.22,
    fogDensity: 0.38,
    cloudDensity: 1.0,
    hasLightning: true,
  },
};

export const UNKNOWN_WMO: WmoDescriptor = {
  code: -1,
  state: "cloudy",
  label: { vi: "Không rõ mã thời tiết", en: "Unknown weather code" },
  icon: "cloud",
  rainIntensity: 0,
  snowIntensity: 0,
  fogDensity: 0,
  cloudDensity: 0.45,
  hasLightning: false,
};

export function getWmoDescriptor(code: number | null | undefined): WmoDescriptor {
  if (code === null || code === undefined || !Number.isFinite(code)) {
    return UNKNOWN_WMO;
  }
  return WMO_TABLE[Math.trunc(code)] ?? UNKNOWN_WMO;
}

export function isPrecipitationCode(code: number | null | undefined): boolean {
  if (code === null || code === undefined) return false;
  const c = Math.trunc(code);
  return (c >= 51 && c <= 67) || (c >= 71 && c <= 86) || c >= 95;
}

export function getKnownWmoCodes(): number[] {
  return Object.keys(WMO_TABLE).map(Number);
}
