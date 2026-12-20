import { getWmoDescriptor } from "@/config/wmo";
import { clamp } from "@/lib/calculations/units";
import type {
  CurrentPrecipitationEvidence,
  EvidenceFreshness,
  HourlyForecast,
  Locale,
  PrecipitationEvidenceSemantic,
  RainVisualParameters,
  WeatherSceneState,
} from "@/types/weather";

export type PrecipitationCategory =
  | "none"
  | "very_light_drizzle"
  | "light_rain"
  | "moderate_rain"
  | "heavy_rain"
  | "intense_showers"
  | "snow"
  | "mixed"
  | "stale"
  | "missing";

export type EvidenceTier =
  | "observation"
  | "radar-point"
  | "model-current"
  | "wmo-code-only"
  | "forecast-preview"
  | "unavailable";

export type DirectObservationInput = {
  validTime: string;
  precipitationRateMmH: number | null;
  isRaining: boolean;
  isSnowing?: boolean;
  freshness: EvidenceFreshness;
  source: string;
};

export type DecodedRadarPointInput = {
  validTime: string;
  dbz: number | null;
  estimatedMmH: number | null;
  freshness: EvidenceFreshness;
  source: string;
};

export type PrecipitationTruthDecision = {
  /** Whether the 3D scene should render active falling rain streaks */
  isRainingVisually: boolean;
  /** Whether the 3D scene should render active falling snow */
  isSnowingVisually: boolean;
  /** Whether precipitation is a preview of a future forecast hour rather than current conditions */
  isForecastPreview: boolean;
  category: PrecipitationCategory;
  sceneState: WeatherSceneState;
  evidenceTier: EvidenceTier;
  semantic: PrecipitationEvidenceSemantic;
  freshness: EvidenceFreshness;
  /** Estimated mm/h computed strictly when intervalSeconds is known; null if interval unknown */
  estimatedRateMmH: number | null;
  /** Raw accumulated mm from provider interval (preserved intact) */
  intervalAccumulationMm: number | null;
  intervalSeconds: number | null;
  source: string;
  validTime: string;
  provenanceLabel: Record<Locale, string>;
  rainVisual: RainVisualParameters;
  snowIntensity: number; // 0..1
  fogDensityBoost: number; // 0..1
  hasLightning: boolean;
};

export const DRY_RAIN_VISUAL: RainVisualParameters = {
  intensity: 0,
  density: 0,
  fallVelocity: 0,
  windInfluence: 0,
  streakLength: 0,
  nearLayerOpacity: 0,
  farLayerOpacity: 0,
  splashStrength: 0,
  cloudDarkening: 0,
  atmosphericContrast: 0,
};

/**
 * Deterministic calibration table mapping verified precipitation category &
 * wind speed into physically plausible 3D scene parameters.
 * Never uses precipitation probability as current rain intensity.
 */
export function computeRainVisualParameters(params: {
  category: PrecipitationCategory;
  estimatedRateMmH: number | null;
  windSpeedKmh: number | null;
  hasLightning: boolean;
}): RainVisualParameters {
  const { category, estimatedRateMmH, windSpeedKmh, hasLightning } = params;
  if (
    category === "none" ||
    category === "snow" ||
    category === "stale" ||
    category === "missing"
  ) {
    return { ...DRY_RAIN_VISUAL };
  }

  const windNorm = clamp((windSpeedKmh ?? 8) / 55, 0.05, 1);

  let baseIntensity = 0.2;
  switch (category) {
    case "very_light_drizzle":
      baseIntensity = 0.2;
      break;
    case "light_rain":
      baseIntensity = 0.42;
      break;
    case "mixed":
      baseIntensity = 0.48;
      break;
    case "moderate_rain":
      baseIntensity = 0.68;
      break;
    case "heavy_rain":
      baseIntensity = 0.88;
      break;
    case "intense_showers":
      baseIntensity = 0.98;
      break;
  }

  // Refine smoothly within category using verified mm/h rate when interval was known
  if (estimatedRateMmH !== null && estimatedRateMmH > 0) {
    const rateNorm = clamp(Math.log1p(estimatedRateMmH) / Math.log1p(18), 0.14, 1);
    baseIntensity = clamp(baseIntensity * 0.65 + rateNorm * 0.35, 0.16, 1);
  }
  if (hasLightning) {
    baseIntensity = clamp(Math.max(baseIntensity, 0.82), 0, 1);
  }

  const density = clamp(0.18 + baseIntensity * 0.82, 0.16, 1);
  const fallVelocity = Number((11.5 + baseIntensity * 13.5).toFixed(2));
  const windInfluence = Number(clamp(windNorm * (0.45 + (1 - baseIntensity * 0.25)), 0.05, 1).toFixed(3));
  const streakLength = Number((0.42 + baseIntensity * 0.88 + windNorm * 0.22).toFixed(3));
  const nearLayerOpacity = Number(clamp(0.24 + baseIntensity * 0.5, 0.2, 0.78).toFixed(3));
  const farLayerOpacity = Number(clamp(0.12 + baseIntensity * 0.34, 0.1, 0.48).toFixed(3));
  const splashStrength = Number(clamp(baseIntensity * 0.95, 0.12, 1).toFixed(3));
  const cloudDarkening = Number(
    clamp(0.25 + baseIntensity * 0.65 + (hasLightning ? 0.12 : 0), 0, 1).toFixed(3)
  );
  const atmosphericContrast = Number(clamp(0.2 + baseIntensity * 0.6, 0, 0.9).toFixed(3));

  return {
    intensity: Number(baseIntensity.toFixed(3)),
    density: Number(density.toFixed(3)),
    fallVelocity,
    windInfluence,
    streakLength,
    nearLayerOpacity,
    farLayerOpacity,
    splashStrength,
    cloudDarkening,
    atmosphericContrast,
  };
}

function classifyRateCategory(params: {
  rateMmH: number | null;
  rainMm: number | null;
  showersMm: number | null;
  snowfallCm: number | null;
  weatherCode: number | null;
}): {
  category: PrecipitationCategory;
  sceneState: WeatherSceneState;
  snowIntensity: number;
  hasLightning: boolean;
} {
  const wmo = getWmoDescriptor(params.weatherCode);
  const code = params.weatherCode !== null ? Math.trunc(params.weatherCode) : null;
  const hasSnowAmount = params.snowfallCm !== null && params.snowfallCm > 0.02;
  const hasLiquidAmount =
    (params.rateMmH !== null && params.rateMmH >= 0.05) ||
    (params.rainMm !== null && params.rainMm >= 0.02) ||
    (params.showersMm !== null && params.showersMm >= 0.02);

  // Mixed precipitation (freezing rain/drizzle, hail storm, or simultaneous liquid + snow)
  const isFreezingCode = code === 56 || code === 57 || code === 66 || code === 67 || code === 96 || code === 99;
  if ((hasSnowAmount && hasLiquidAmount) || isFreezingCode) {
    return {
      category: "mixed",
      sceneState: wmo.hasLightning ? "thunderstorm" : "rain",
      snowIntensity: clamp(Math.max(wmo.snowIntensity, hasSnowAmount ? 0.45 : 0.22), 0.18, 0.75),
      hasLightning: wmo.hasLightning,
    };
  }

  // Pure snow
  if (hasSnowAmount || wmo.state === "snow") {
    const snowScale = params.snowfallCm !== null ? clamp(params.snowfallCm / 1.5, 0.25, 1) : wmo.snowIntensity;
    return {
      category: "snow",
      sceneState: "snow",
      snowIntensity: clamp(Math.max(wmo.snowIntensity, snowScale), 0.25, 1),
      hasLightning: false,
    };
  }

  // Thunderstorm
  if (wmo.hasLightning) {
    const isHeavy = (params.rateMmH ?? 0) >= 6 || code === 99 || code === 96;
    return {
      category: isHeavy ? "intense_showers" : "heavy_rain",
      sceneState: "thunderstorm",
      snowIntensity: 0,
      hasLightning: true,
    };
  }

  // Showers vs stratiform rain when accumulation/rate is known
  const rate = params.rateMmH;
  const isShower = (params.showersMm !== null && params.showersMm > 0.05) || code === 80 || code === 81 || code === 82;

  if (rate !== null && rate >= 0.05) {
    if (rate >= 10 || (isShower && rate >= 6) || code === 82) {
      return { category: "intense_showers", sceneState: "heavy_rain", snowIntensity: 0, hasLightning: false };
    }
    if (rate >= 4.5 || code === 65) {
      return { category: "heavy_rain", sceneState: "heavy_rain", snowIntensity: 0, hasLightning: false };
    }
    if (rate >= 1.5 || code === 63 || code === 81) {
      return { category: "moderate_rain", sceneState: "rain", snowIntensity: 0, hasLightning: false };
    }
    if (rate >= 0.35 || code === 61 || code === 80) {
      return { category: "light_rain", sceneState: "rain", snowIntensity: 0, hasLightning: false };
    }
    return { category: "very_light_drizzle", sceneState: "drizzle", snowIntensity: 0, hasLightning: false };
  }

  // Supporting current WMO code when liquid accumulation is missing/0
  if (wmo.state === "heavy_rain") {
    return { category: "heavy_rain", sceneState: "heavy_rain", snowIntensity: 0, hasLightning: false };
  }
  if (wmo.state === "rain") {
    return {
      category: code === 63 || code === 81 ? "moderate_rain" : "light_rain",
      sceneState: "rain",
      snowIntensity: 0,
      hasLightning: false,
    };
  }
  if (wmo.state === "drizzle") {
    return { category: "very_light_drizzle", sceneState: "drizzle", snowIntensity: 0, hasLightning: false };
  }

  return {
    category: "none",
    sceneState: wmo.state,
    snowIntensity: 0,
    hasLightning: false,
  };
}

/**
 * Evaluates live precipitation truth using strict evidence priority:
 * 1. Fresh direct observational evidence (if provided)
 * 2. Fresh decoded point radar evidence (if provided — never inferred from raw tiles)
 * 3. Fresh model-derived current precipitation with documented interval semantics
 * 4. Supporting current WMO code (never previous-hour rainfall or future probability)
 *
 * Stale or missing evidence NEVER activates rain particles.
 */
export function evaluateCurrentPrecipitationTruth(params: {
  evidence: CurrentPrecipitationEvidence | null | undefined;
  windSpeedKmh: number | null;
  observation?: DirectObservationInput | null;
  radarPoint?: DecodedRadarPointInput | null;
}): PrecipitationTruthDecision {
  const { evidence, windSpeedKmh, observation, radarPoint } = params;

  // Tier 1: Fresh direct station observation
  if (observation && observation.freshness === "fresh") {
    const rate = observation.precipitationRateMmH;
    const isWet = observation.isRaining || (rate !== null && rate >= 0.05);
    const category: PrecipitationCategory = observation.isSnowing
      ? isWet
        ? "mixed"
        : "snow"
      : !isWet
      ? "none"
      : (rate ?? 0) >= 8
      ? "intense_showers"
      : (rate ?? 0) >= 4.5
      ? "heavy_rain"
      : (rate ?? 0) >= 1.5
      ? "moderate_rain"
      : (rate ?? 0) >= 0.35
      ? "light_rain"
      : "very_light_drizzle";
    const sceneState: WeatherSceneState =
      category === "none"
        ? getWmoDescriptor(evidence?.weatherCode).state
        : category === "snow"
        ? "snow"
        : category === "very_light_drizzle"
        ? "drizzle"
        : category === "heavy_rain" || category === "intense_showers"
        ? "heavy_rain"
        : "rain";
    const rainVisual = computeRainVisualParameters({
      category,
      estimatedRateMmH: rate,
      windSpeedKmh,
      hasLightning: false,
    });
    return {
      isRainingVisually: rainVisual.intensity > 0,
      isSnowingVisually: category === "snow" || category === "mixed",
      isForecastPreview: false,
      category,
      sceneState,
      evidenceTier: "observation",
      semantic: "observation",
      freshness: "fresh",
      estimatedRateMmH: rate,
      intervalAccumulationMm: null,
      intervalSeconds: null,
      source: observation.source,
      validTime: observation.validTime,
      provenanceLabel: {
        vi: `Quan trắc trực tiếp (${observation.source})`,
        en: `Direct observation (${observation.source})`,
      },
      rainVisual,
      snowIntensity: category === "snow" ? 0.65 : category === "mixed" ? 0.35 : 0,
      fogDensityBoost: 0,
      hasLightning: false,
    };
  }

  // Tier 2: Fresh decoded point radar evidence (only when explicitly decoded)
  if (radarPoint && radarPoint.freshness === "fresh" && radarPoint.estimatedMmH !== null) {
    const rate = radarPoint.estimatedMmH;
    const category: PrecipitationCategory =
      rate < 0.1
        ? "none"
        : rate >= 10
        ? "intense_showers"
        : rate >= 4.5
        ? "heavy_rain"
        : rate >= 1.5
        ? "moderate_rain"
        : rate >= 0.4
        ? "light_rain"
        : "very_light_drizzle";
    const rainVisual = computeRainVisualParameters({
      category,
      estimatedRateMmH: rate,
      windSpeedKmh,
      hasLightning: false,
    });
    return {
      isRainingVisually: rainVisual.intensity > 0,
      isSnowingVisually: false,
      isForecastPreview: false,
      category,
      sceneState:
        category === "none"
          ? getWmoDescriptor(evidence?.weatherCode).state
          : category === "heavy_rain" || category === "intense_showers"
          ? "heavy_rain"
          : category === "very_light_drizzle"
          ? "drizzle"
          : "rain",
      evidenceTier: "radar-point",
      semantic: "observation",
      freshness: "fresh",
      estimatedRateMmH: rate,
      intervalAccumulationMm: null,
      intervalSeconds: null,
      source: radarPoint.source,
      validTime: radarPoint.validTime,
      provenanceLabel: {
        vi: `Radar giải mã tại điểm (${radarPoint.source})`,
        en: `Decoded point radar (${radarPoint.source})`,
      },
      rainVisual,
      snowIntensity: 0,
      fogDensityBoost: 0,
      hasLightning: false,
    };
  }

  // Missing / unavailable evidence
  if (!evidence || evidence.freshness === "unavailable") {
    return {
      isRainingVisually: false,
      isSnowingVisually: false,
      isForecastPreview: false,
      category: "missing",
      sceneState: "cloudy",
      evidenceTier: "unavailable",
      semantic: "unknown",
      freshness: "unavailable",
      estimatedRateMmH: null,
      intervalAccumulationMm: null,
      intervalSeconds: null,
      source: evidence?.source ?? "unavailable",
      validTime: evidence?.validTime ?? "",
      provenanceLabel: {
        vi: "Chưa có dữ liệu mưa hiện tại",
        en: "Current precipitation evidence unavailable",
      },
      rainVisual: { ...DRY_RAIN_VISUAL },
      snowIntensity: 0,
      fogDensityBoost: 0,
      hasLightning: false,
    };
  }

  // Stale cached data must NOT keep active rain running indefinitely
  if (evidence.freshness === "stale") {
    const wmo = getWmoDescriptor(evidence.weatherCode);
    const safeSky: WeatherSceneState =
      wmo.state === "clear" || wmo.state === "mostly_clear" || wmo.state === "fog"
        ? wmo.state
        : "overcast";
    return {
      isRainingVisually: false,
      isSnowingVisually: false,
      isForecastPreview: false,
      category: "stale",
      sceneState: safeSky,
      evidenceTier: "unavailable",
      semantic: evidence.semantic,
      freshness: "stale",
      estimatedRateMmH: null,
      intervalAccumulationMm: evidence.precipitationMm,
      intervalSeconds: evidence.intervalSeconds,
      source: evidence.source,
      validTime: evidence.validTime,
      provenanceLabel: {
        vi: "Dữ liệu cũ — tạm tắt mô phỏng mưa",
        en: "Stale data — active rain simulation paused",
      },
      rainVisual: { ...DRY_RAIN_VISUAL },
      snowIntensity: 0,
      fogDensityBoost: 0,
      hasLightning: false,
    };
  }

  // Tier 3 & 4: Fresh Open-Meteo model-derived current evidence
  const totalLiquidMm =
    evidence.precipitationMm !== null
      ? evidence.precipitationMm
      : evidence.rainMm !== null || evidence.showersMm !== null
      ? (evidence.rainMm ?? 0) + (evidence.showersMm ?? 0)
      : null;

  // Convert interval accumulation -> mm/h ONLY when intervalSeconds is explicitly known & positive
  const estimatedRateMmH =
    totalLiquidMm !== null &&
    evidence.intervalSeconds !== null &&
    evidence.intervalSeconds > 0
      ? Number(((totalLiquidMm * 3600) / evidence.intervalSeconds).toFixed(2))
      : null;

  const hasLiquidMeas = totalLiquidMm !== null && totalLiquidMm >= 0.02;
  const hasSnowMeas = evidence.snowfallCm !== null && evidence.snowfallCm >= 0.02;

  const classified = classifyRateCategory({
    rateMmH: estimatedRateMmH,
    rainMm: evidence.rainMm,
    showersMm: evidence.showersMm,
    snowfallCm: evidence.snowfallCm,
    weatherCode: evidence.weatherCode,
  });

  // If accumulation over the latest interval is explicitly 0 mm AND snow is 0,
  // avoid false active heavy rain from a lingering backward-looking hourly WMO code
  const explicitZeroInterval =
    totalLiquidMm !== null &&
    totalLiquidMm === 0 &&
    (evidence.snowfallCm === null || evidence.snowfallCm === 0) &&
    evidence.intervalSeconds !== null;

  let finalCategory = classified.category;
  let finalSceneState = classified.sceneState;
  let finalSnow = classified.snowIntensity;
  let finalLightning = classified.hasLightning;
  let tier: EvidenceTier = hasLiquidMeas || hasSnowMeas ? "model-current" : "wmo-code-only";

  if (explicitZeroInterval && !classified.hasLightning && finalCategory !== "none") {
    // Allow at most subtle overcast sky when latest 15-min interval recorded 0.00 mm
    finalCategory = "none";
    finalSceneState = "overcast";
    finalSnow = 0;
    finalLightning = false;
    tier = "model-current";
  }

  const rainVisual = computeRainVisualParameters({
    category: finalCategory,
    estimatedRateMmH,
    windSpeedKmh,
    hasLightning: finalLightning,
  });

  const mins =
    evidence.intervalSeconds !== null ? Math.round(evidence.intervalSeconds / 60) : null;

  const provenanceLabel: Record<Locale, string> =
    evidence.semantic === "backward-looking-accumulation" && mins !== null
      ? {
          vi: `Mô hình Open-Meteo (tích lũy ${mins} phút gần nhất)`,
          en: `Open-Meteo model (${mins}-min interval accumulation)`,
        }
      : {
          vi:
            mins !== null
              ? `Mô hình Open-Meteo (khung ${mins} phút, không phải cảm biến tại chỗ)`
              : "Mô hình Open-Meteo (ước tính hiện tại)",
          en:
            mins !== null
              ? `Open-Meteo model (${mins}-min step, model-derived)`
              : "Open-Meteo model-derived current",
        };

  return {
    isRainingVisually: rainVisual.intensity > 0,
    isSnowingVisually: finalSnow > 0.05,
    isForecastPreview: false,
    category: finalCategory,
    sceneState: finalSceneState,
    evidenceTier: tier,
    semantic: evidence.semantic,
    freshness: "fresh",
    estimatedRateMmH,
    intervalAccumulationMm: totalLiquidMm,
    intervalSeconds: evidence.intervalSeconds,
    source: evidence.source,
    validTime: evidence.validTime,
    provenanceLabel,
    rainVisual,
    snowIntensity: finalSnow,
    fogDensityBoost: finalSceneState === "fog" ? 0.75 : 0,
    hasLightning: finalLightning,
  };
}

/**
 * Evaluates a user-selected future forecast hour purely as a visual preview.
 * Explicitly tagged `isForecastPreview: true` so UI never confuses it with live rain.
 */
export function evaluateForecastHourPreview(
  hour: HourlyForecast
): PrecipitationTruthDecision {
  const liquidMm =
    hour.precipitation !== null
      ? hour.precipitation
      : hour.rain !== null || hour.showers !== null
      ? (hour.rain ?? 0) + (hour.showers ?? 0)
      : null;

  // Open-Meteo hourly precipitation is an accumulation over the preceding 1 hour (3600s)
  const classified = classifyRateCategory({
    rateMmH: liquidMm,
    rainMm: hour.rain,
    showersMm: hour.showers,
    snowfallCm: hour.snowfall,
    weatherCode: hour.weatherCode,
  });

  const rainVisual = computeRainVisualParameters({
    category: classified.category,
    estimatedRateMmH: liquidMm,
    windSpeedKmh: hour.windSpeed,
    hasLightning: classified.hasLightning,
  });

  return {
    isRainingVisually: rainVisual.intensity > 0,
    isSnowingVisually: classified.snowIntensity > 0.05,
    isForecastPreview: true,
    category: classified.category,
    sceneState: classified.sceneState,
    evidenceTier: "forecast-preview",
    semantic: "forecast-preview",
    freshness: "fresh",
    estimatedRateMmH: liquidMm,
    intervalAccumulationMm: liquidMm,
    intervalSeconds: 3600,
    source: "open-meteo:hourly-forecast",
    validTime: hour.time,
    provenanceLabel: {
      vi: "Xem trước dự báo theo giờ (chưa phải hiện tại)",
      en: "Hourly forecast preview (not current conditions)",
    },
    rainVisual,
    snowIntensity: classified.snowIntensity,
    fogDensityBoost: classified.sceneState === "fog" ? 0.75 : 0,
    hasLightning: classified.hasLightning,
  };
}
