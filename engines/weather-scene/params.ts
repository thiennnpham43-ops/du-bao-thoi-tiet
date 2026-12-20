import { getWmoDescriptor } from "@/config/wmo";
import {
  DRY_RAIN_VISUAL,
  type PrecipitationTruthDecision,
} from "@/engines/precipitation-truth";
import { clamp } from "@/lib/calculations/units";
import type {
  DayPhase,
  RainVisualParameters,
  WeatherSceneState,
} from "@/types/weather";

export type AtmosphericSceneParams = {
  state: WeatherSceneState;
  dayPhase: DayPhase;
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  sunColor: string;
  sunElevation: number; // -1..1 normalized for sky shader placement
  sunAzimuthRad: number;
  sunIntensity: number; // 0..1
  moonIntensity: number; // 0..1
  moonPhase: number; // 0..1
  moonFraction: number; // 0..1
  starOpacity: number; // 0..1
  cloudLow: number; // 0..1
  cloudMid: number; // 0..1
  cloudHigh: number; // 0..1
  cloudColor: string;
  cloudShadowColor: string;
  cloudSpeed: number;
  windAngleRad: number;
  windSpeedKmh: number;
  rainIntensity: number; // 0..1 (mirrors rainVisual.intensity for compatibility)
  rainVisual: RainVisualParameters;
  snowIntensity: number; // 0..1
  fogDensity: number; // 0..0.06
  fogColor: string;
  hasLightning: boolean;
  horizonGlow: number;
};

type SkyPalette = {
  zenith: string;
  mid: string;
  horizon: string;
  sunColor: string;
  cloudLight: string;
  cloudShadow: string;
  horizonGlow: number;
};

const PHASE_PALETTES: Record<DayPhase, SkyPalette> = {
  dawn: {
    zenith: "#10203a",
    mid: "#2b4269",
    horizon: "#c47d5a",
    sunColor: "#ffd2a6",
    cloudLight: "#f0c8b0",
    cloudShadow: "#2b3752",
    horizonGlow: 0.75,
  },
  morning: {
    zenith: "#123c73",
    mid: "#2865a3",
    horizon: "#8dbbe0",
    sunColor: "#fff1d6",
    cloudLight: "#eef5fb",
    cloudShadow: "#5c7a9b",
    horizonGlow: 0.5,
  },
  noon: {
    zenith: "#0c3f7c",
    mid: "#1e6ab0",
    horizon: "#7cb4df",
    sunColor: "#fffaf0",
    cloudLight: "#f8fbff",
    cloudShadow: "#5a7c9e",
    horizonGlow: 0.35,
  },
  afternoon: {
    zenith: "#133b6e",
    mid: "#2d6096",
    horizon: "#9db4c8",
    sunColor: "#ffe4bd",
    cloudLight: "#f5e9dc",
    cloudShadow: "#4a617d",
    horizonGlow: 0.45,
  },
  sunset: {
    zenith: "#122443",
    mid: "#3e466e",
    horizon: "#d17a4d",
    sunColor: "#ffbe7b",
    cloudLight: "#f2bfa0",
    cloudShadow: "#2f3554",
    horizonGlow: 0.85,
  },
  dusk: {
    zenith: "#091326",
    mid: "#192948",
    horizon: "#4a4364",
    sunColor: "#f0a070",
    cloudLight: "#6f6c8a",
    cloudShadow: "#141d31",
    horizonGlow: 0.42,
  },
  night: {
    zenith: "#040812",
    mid: "#0a1529",
    horizon: "#162947",
    sunColor: "#cfe2ff",
    cloudLight: "#334866",
    cloudShadow: "#091221",
    horizonGlow: 0.2,
  },
};

export function resolveAtmosphericParams(input: {
  weatherCode: number | null;
  dayPhase: DayPhase;
  solarAltitudeDeg: number;
  solarAzimuthDeg: number;
  cloudCover: number | null;
  cloudCoverLow?: number | null;
  cloudCoverMid?: number | null;
  cloudCoverHigh?: number | null;
  windSpeedKmh?: number | null;
  windDirectionDeg?: number | null;
  visibilityM?: number | null;
  moonPhase?: number;
  moonFraction?: number;
  /** Verified precipitation truth decision — drives all visual rain/snow/lightning */
  truth?: PrecipitationTruthDecision | null;
}): AtmosphericSceneParams {
  const wmo = getWmoDescriptor(input.weatherCode);
  const truth = input.truth ?? null;
  const effectiveState: WeatherSceneState = truth ? truth.sceneState : wmo.state;
  const rainVisual: RainVisualParameters = truth
    ? truth.rainVisual
    : { ...DRY_RAIN_VISUAL };
  const snowIntensity = truth ? truth.snowIntensity : 0;
  const hasLightning = truth ? truth.hasLightning : false;

  const base = PHASE_PALETTES[input.dayPhase];
  const isNightLike = input.dayPhase === "night" || input.dayPhase === "dusk";

  const minCloudForRain =
    rainVisual.intensity > 0 ? clamp(0.68 + rainVisual.cloudDarkening * 0.3, 0.68, 0.98) : 0;
  const totalCloud = clamp(
    Math.max(
      input.cloudCover !== null ? input.cloudCover / 100 : wmo.cloudDensity,
      minCloudForRain
    ),
    0,
    1
  );
  const cloudLow =
    input.cloudCoverLow !== null && input.cloudCoverLow !== undefined
      ? clamp(Math.max(input.cloudCoverLow / 100, minCloudForRain * 0.9), 0, 1)
      : totalCloud * 0.85;
  const cloudMid =
    input.cloudCoverMid !== null && input.cloudCoverMid !== undefined
      ? clamp(Math.max(input.cloudCoverMid / 100, minCloudForRain * 0.8), 0, 1)
      : totalCloud * 0.72;
  const cloudHigh =
    input.cloudCoverHigh !== null && input.cloudCoverHigh !== undefined
      ? clamp(input.cloudCoverHigh / 100, 0, 1)
      : totalCloud * 0.55;

  const isStorm = effectiveState === "thunderstorm";
  const isHeavyRain = effectiveState === "heavy_rain" || rainVisual.intensity >= 0.72;
  const isOvercast =
    effectiveState === "overcast" ||
    effectiveState === "rain" ||
    effectiveState === "drizzle";

  let skyZenith = base.zenith;
  let skyMid = base.mid;
  let skyHorizon = base.horizon;
  let cloudColor = base.cloudLight;
  let cloudShadowColor = base.cloudShadow;

  if (isStorm) {
    skyZenith = isNightLike ? "#060914" : "#141d2c";
    skyMid = isNightLike ? "#0d1424" : "#223045";
    skyHorizon = isNightLike ? "#182336" : "#37475e";
    cloudColor = isNightLike ? "#324159" : "#51637d";
    cloudShadowColor = "#0a101a";
  } else if (isHeavyRain) {
    skyZenith = isNightLike ? "#070c17" : "#192638";
    skyMid = isNightLike ? "#101b2c" : "#293c54";
    skyHorizon = isNightLike ? "#1c2c44" : "#495e78";
    cloudColor = isNightLike ? "#3c4f69" : "#6b8099";
    cloudShadowColor = "#101a28";
  } else if (isOvercast && !isNightLike) {
    skyZenith = "#1f324a";
    skyMid = "#354c69";
    skyHorizon = "#6b829c";
    cloudColor = "#b9c8d9";
    cloudShadowColor = "#34465c";
  } else if (effectiveState === "fog" && !isNightLike) {
    skyZenith = "#2c3d52";
    skyMid = "#53687f";
    skyHorizon = "#95a7b8";
    cloudColor = "#cdd8e3";
    cloudShadowColor = "#5a6d82";
  } else if (effectiveState === "snow" && !isNightLike) {
    skyZenith = "#28394f";
    skyMid = "#495f78";
    skyHorizon = "#8ea3b8";
    cloudColor = "#dce6f0";
    cloudShadowColor = "#4e6278";
  }

  const visFogBoost =
    input.visibilityM !== null &&
    input.visibilityM !== undefined &&
    input.visibilityM < 8000
      ? clamp((8000 - input.visibilityM) / 8000, 0, 0.85)
      : 0;
  const fogDensity = clamp(
    0.008 +
      (effectiveState === "fog" ? 0.038 : wmo.fogDensity * 0.025) +
      rainVisual.atmosphericContrast * 0.015 +
      visFogBoost * 0.022,
    0.006,
    0.058
  );

  const sunClearFactor = clamp(
    1 - totalCloud * 0.68 - (isStorm ? 0.35 : 0) - rainVisual.cloudDarkening * 0.25,
    0.1,
    1
  );
  const sunElevationNorm = clamp(input.solarAltitudeDeg / 75, -0.6, 1.0);
  const sunIntensity =
    input.solarAltitudeDeg > -6
      ? clamp((input.solarAltitudeDeg + 6) / 24, 0, 1) * sunClearFactor
      : 0;

  const moonIntensity = isNightLike
    ? clamp(1 - totalCloud * 0.65, 0.1, 1)
    : 0;
  const starOpacity = isNightLike
    ? clamp(
        (input.dayPhase === "night" ? 0.92 : 0.38) *
          clamp(1 - totalCloud * 0.88, 0.05, 1),
        0,
        1
      )
    : 0;

  const windSpeedKmh = input.windSpeedKmh ?? 10;
  const cloudSpeed = clamp(0.008 + (windSpeedKmh / 60) * 0.048, 0.008, 0.08);
  const windAngleRad = (((input.windDirectionDeg ?? 225) + 180) * Math.PI) / 180;
  const sunAzimuthRad = ((input.solarAzimuthDeg - 180) * Math.PI) / 180;

  return {
    state: effectiveState,
    dayPhase: input.dayPhase,
    skyZenith,
    skyMid,
    skyHorizon,
    sunColor: base.sunColor,
    sunElevation: sunElevationNorm,
    sunAzimuthRad,
    sunIntensity,
    moonIntensity,
    moonPhase: input.moonPhase ?? 0.35,
    moonFraction: input.moonFraction ?? 0.65,
    starOpacity,
    cloudLow,
    cloudMid,
    cloudHigh,
    cloudColor,
    cloudShadowColor,
    cloudSpeed,
    windAngleRad,
    windSpeedKmh,
    rainIntensity: rainVisual.intensity,
    rainVisual,
    snowIntensity,
    fogDensity,
    fogColor: skyHorizon,
    hasLightning,
    horizonGlow: base.horizonGlow * sunClearFactor,
  };
}

export function isWebGLAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}
