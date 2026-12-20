import {
  convertPrecip,
  convertPressure,
  convertTemp,
  convertVisibility,
  convertWind,
  formatPrecipUnit,
  formatPressureUnit,
  formatTempUnit,
  formatVisibilityUnit,
  formatWindUnit,
} from "@/lib/calculations/units";
import type {
  PrecipUnit,
  PressureUnit,
  TempUnit,
  VisibilityUnit,
  WindUnit,
} from "@/types/weather";

export function formatTemp(
  valueC: number | null,
  unit: TempUnit,
  options?: { decimals?: number; showUnit?: boolean }
): string {
  const converted = convertTemp(valueC, unit);
  if (converted === null) return "—";
  const decimals = options?.decimals ?? 0;
  const formatted = converted.toFixed(decimals);
  return options?.showUnit === false
    ? `${formatted}°`
    : `${formatted}${formatTempUnit(unit)}`;
}

export function formatWind(
  valueKmh: number | null,
  unit: WindUnit,
  decimals = 1
): string {
  const converted = convertWind(valueKmh, unit);
  if (converted === null) return "—";
  return `${converted.toFixed(decimals)} ${formatWindUnit(unit)}`;
}

export function formatPrecip(
  valueMm: number | null,
  unit: PrecipUnit,
  decimals?: number
): string {
  const converted = convertPrecip(valueMm, unit);
  if (converted === null) return "—";
  const d = decimals ?? (unit === "in" ? 2 : 1);
  return `${converted.toFixed(d)} ${formatPrecipUnit(unit)}`;
}

export function formatPressure(
  valueHpa: number | null,
  unit: PressureUnit
): string {
  const converted = convertPressure(valueHpa, unit);
  if (converted === null) return "—";
  const d = unit === "inhg" ? 2 : 0;
  return `${converted.toFixed(d)} ${formatPressureUnit(unit)}`;
}

export function formatVisibility(
  valueMeters: number | null,
  unit: VisibilityUnit
): string {
  const converted = convertVisibility(valueMeters, unit);
  if (converted === null) return "—";
  return `${converted.toFixed(1)} ${formatVisibilityUnit(unit)}`;
}

export function formatPercent(value: number | null, decimals = 0): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(decimals)}%`;
}

export function formatDurationSeconds(seconds: number | null, locale: "vi" | "en"): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "—";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.round((seconds % 3600) / 60);
  return locale === "vi" ? `${hrs}g ${mins}p` : `${hrs}h ${mins}m`;
}
