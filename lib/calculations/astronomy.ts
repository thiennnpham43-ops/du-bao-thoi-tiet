import SunCalc from "suncalc";
import type { DayPhase } from "@/types/weather";

export type SolarContext = {
  altitudeDeg: number;
  azimuthDeg: number; // 0 = North, 90 = East, 180 = South, 270 = West
  dayPhase: DayPhase;
  moonPhase: number; // 0..1 (0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter)
  moonFraction: number; // 0..1 illumination
  moonAngleRad: number;
  moonAltitudeDeg: number;
  moonAzimuthDeg: number;
};

const RAD_TO_DEG = 180 / Math.PI;

/**
 * Computes solar & lunar geometry using SunCalc.
 * Converts SunCalc's azimuth convention (0 = South, positive Westward)
 * to standard compass bearing (0 = North, 90 = East, 180 = South, 270 = West).
 */
export function computeSolarContext(
  date: Date,
  latitude: number,
  longitude: number
): SolarContext {
  const sunPos = SunCalc.getPosition(date, latitude, longitude);
  const moonPos = SunCalc.getMoonPosition(date, latitude, longitude);
  const moonIllum = SunCalc.getMoonIllumination(date);

  const altitudeDeg = sunPos.altitude * RAD_TO_DEG;
  const azimuthDeg = ((sunPos.azimuth * RAD_TO_DEG + 180) % 360 + 360) % 360;
  const moonAltitudeDeg = moonPos.altitude * RAD_TO_DEG;
  const moonAzimuthDeg = ((moonPos.azimuth * RAD_TO_DEG + 180) % 360 + 360) % 360;

  const isMorningSide = azimuthDeg < 180;
  const dayPhase = classifyDayPhase(altitudeDeg, isMorningSide);

  return {
    altitudeDeg,
    azimuthDeg,
    dayPhase,
    moonPhase: moonIllum.phase,
    moonFraction: moonIllum.fraction,
    moonAngleRad: moonIllum.angle,
    moonAltitudeDeg,
    moonAzimuthDeg,
  };
}

export function classifyDayPhase(
  altitudeDeg: number,
  isMorningSide: boolean
): DayPhase {
  if (altitudeDeg < -12) return "night";
  if (altitudeDeg < -2) return isMorningSide ? "dawn" : "dusk";
  if (altitudeDeg < 10) return isMorningSide ? "morning" : "sunset";
  if (altitudeDeg < 34) return isMorningSide ? "morning" : "afternoon";
  return "noon";
}

export function getMoonPhaseLabel(
  phase: number,
  locale: "vi" | "en"
): string {
  const p = ((phase % 1) + 1) % 1;
  if (locale === "vi") {
    if (p < 0.03 || p > 0.97) return "Trăng mới";
    if (p < 0.22) return "Trăng lưỡi liềm đầu tháng";
    if (p < 0.28) return "Trăng thượng huyền";
    if (p < 0.47) return "Trăng khuyết đầu tháng";
    if (p < 0.53) return "Trăng tròn";
    if (p < 0.72) return "Trăng khuyết cuối tháng";
    if (p < 0.78) return "Trăng hạ huyền";
    return "Trăng lưỡi liềm cuối tháng";
  }
  if (p < 0.03 || p > 0.97) return "New Moon";
  if (p < 0.22) return "Waxing Crescent";
  if (p < 0.28) return "First Quarter";
  if (p < 0.47) return "Waxing Gibbous";
  if (p < 0.53) return "Full Moon";
  if (p < 0.72) return "Waning Gibbous";
  if (p < 0.78) return "Last Quarter";
  return "Waning Crescent";
}

export type AstronomyDaySchedule = {
  sunrise: Date | null;
  sunset: Date | null;
  solarNoon: Date | null;
  civilDawn: Date | null;
  civilDusk: Date | null;
  nauticalDawn: Date | null;
  nauticalDusk: Date | null;
  astroDawn: Date | null;
  astroDusk: Date | null;
  moonrise: Date | null;
  moonset: Date | null;
  alwaysUp: boolean;
  alwaysDown: boolean;
};

function validDate(d: Date | undefined): Date | null {
  if (!d || Number.isNaN(d.getTime())) return null;
  return d;
}

export function computeAstronomySchedule(
  date: Date,
  latitude: number,
  longitude: number
): AstronomyDaySchedule {
  const times = SunCalc.getTimes(date, latitude, longitude);
  const moonTimes = SunCalc.getMoonTimes(date, latitude, longitude);
  return {
    sunrise: validDate(times.sunrise),
    sunset: validDate(times.sunset),
    solarNoon: validDate(times.solarNoon),
    civilDawn: validDate(times.dawn),
    civilDusk: validDate(times.dusk),
    nauticalDawn: validDate(times.nauticalDawn),
    nauticalDusk: validDate(times.nauticalDusk),
    astroDawn: validDate(times.nightEnd),
    astroDusk: validDate(times.night),
    moonrise: validDate(moonTimes.rise),
    moonset: validDate(moonTimes.set),
    alwaysUp: Boolean(moonTimes.alwaysUp),
    alwaysDown: Boolean(moonTimes.alwaysDown),
  };
}

/**
 * Estimates sky-viewing quality from real cloud coverage, moonlight illumination,
 * and optional visibility. Explicitly presented as an estimate, never a guarantee.
 */
export function estimateSkyVisibility(params: {
  cloudCover: number | null;
  moonFraction: number | null;
  visibilityM: number | null;
}): {
  score: number | null;
  rating: "excellent" | "good" | "moderate" | "poor" | "unavailable";
} {
  if (params.cloudCover === null) {
    return { score: null, rating: "unavailable" };
  }
  const cloudPenalty = params.cloudCover * 0.72;
  const moonPenalty = params.moonFraction !== null ? params.moonFraction * 18 : 0;
  let visPenalty = 0;
  if (params.visibilityM !== null) {
    if (params.visibilityM < 2000) visPenalty = 22;
    else if (params.visibilityM < 5000) visPenalty = 12;
    else if (params.visibilityM < 10000) visPenalty = 5;
  }
  const score = Math.round(Math.max(0, Math.min(100, 100 - cloudPenalty - moonPenalty - visPenalty)));
  if (score >= 78) return { score, rating: "excellent" };
  if (score >= 58) return { score, rating: "good" };
  if (score >= 35) return { score, rating: "moderate" };
  return { score, rating: "poor" };
}
