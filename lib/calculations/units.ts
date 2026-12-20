import type {
  PrecipUnit,
  PressureUnit,
  TempUnit,
  VisibilityUnit,
  WindUnit,
} from "@/types/weather";

export const COMPASS_DIRECTIONS_8 = [
  "N",
  "NE",
  "E",
  "SE",
  "S",
  "SW",
  "W",
  "NW",
] as const;

export const COMPASS_DIRECTIONS_VI = [
  "B",
  "ĐB",
  "Đ",
  "ĐN",
  "N",
  "TN",
  "T",
  "TB",
] as const;

export function cToF(c: number): number {
  return (c * 9) / 5 + 32;
}

export function fToC(f: number): number {
  return ((f - 32) * 5) / 9;
}

export function convertTemp(valueC: number | null, unit: TempUnit): number | null {
  if (valueC === null || !Number.isFinite(valueC)) return null;
  return unit === "f" ? cToF(valueC) : valueC;
}

export function convertWind(
  valueKmh: number | null,
  unit: WindUnit
): number | null {
  if (valueKmh === null || !Number.isFinite(valueKmh)) return null;
  switch (unit) {
    case "ms":
      return valueKmh / 3.6;
    case "mph":
      return valueKmh * 0.621371;
    default:
      return valueKmh;
  }
}

export function convertPrecip(
  valueMm: number | null,
  unit: PrecipUnit
): number | null {
  if (valueMm === null || !Number.isFinite(valueMm)) return null;
  return unit === "in" ? valueMm / 25.4 : valueMm;
}

export function convertPressure(
  valueHpa: number | null,
  unit: PressureUnit
): number | null {
  if (valueHpa === null || !Number.isFinite(valueHpa)) return null;
  return unit === "inhg" ? valueHpa * 0.029529983071445 : valueHpa;
}

export function convertVisibility(
  valueMeters: number | null,
  unit: VisibilityUnit
): number | null {
  if (valueMeters === null || !Number.isFinite(valueMeters)) return null;
  const km = valueMeters / 1000;
  return unit === "mi" ? km * 0.621371 : km;
}

export function degreesToCompass(
  degrees: number | null,
  locale: "vi" | "en" = "vi"
): string | null {
  if (degrees === null || !Number.isFinite(degrees)) return null;
  const normalized = ((degrees % 360) + 360) % 360;
  const idx = Math.round(normalized / 45) % 8;
  return locale === "vi"
    ? (COMPASS_DIRECTIONS_VI[idx] ?? null)
    : (COMPASS_DIRECTIONS_8[idx] ?? null);
}

/**
 * Computes the target rotation angle closest to `previousDeg` so a compass
 * arrow takes the shortest angular path across the 0/360° seam.
 */
export function shortestAngleDelta(
  previousDeg: number,
  targetDeg: number
): number {
  const prevNorm = ((previousDeg % 360) + 360) % 360;
  const targetNorm = ((targetDeg % 360) + 360) % 360;
  let delta = targetNorm - prevNorm;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return delta;
}

export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function roundCoord(coord: number, precision = 3): number {
  const factor = 10 ** precision;
  return Math.round(coord * factor) / factor;
}

/**
 * Moving average that preserves null positions and never fabricates missing points.
 */
export function rollingAverage(
  values: Array<number | null>,
  windowSize = 3
): Array<number | null> {
  if (windowSize <= 1) return [...values];
  const half = Math.floor(windowSize / 2);
  return values.map((v, i) => {
    if (v === null || !Number.isFinite(v)) return null;
    let sum = 0;
    let count = 0;
    for (let j = i - half; j <= i + half; j++) {
      const sample = values[j];
      if (sample !== null && sample !== undefined && Number.isFinite(sample)) {
        sum += sample;
        count += 1;
      }
    }
    return count > 0 ? sum / count : null;
  });
}

export function formatTempUnit(unit: TempUnit): string {
  return unit === "f" ? "°F" : "°C";
}

export function formatWindUnit(unit: WindUnit): string {
  switch (unit) {
    case "ms":
      return "m/s";
    case "mph":
      return "mph";
    default:
      return "km/h";
  }
}

export function formatPrecipUnit(unit: PrecipUnit): string {
  return unit === "in" ? "in" : "mm";
}

export function formatPressureUnit(unit: PressureUnit): string {
  return unit === "inhg" ? "inHg" : "hPa";
}

export function formatVisibilityUnit(unit: VisibilityUnit): string {
  return unit === "mi" ? "mi" : "km";
}
