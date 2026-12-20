import type { AnimationMode, InternalGraphicsProfile } from "@/types/weather";

export type GlassDropsMode = "auto" | "on" | "off";

export type GlassDropsBudget = {
  active: boolean;
  animated: boolean;
  intensity: number; // 0..1
  staticCount: number;
  movingCount: number;
  maxDpr: number;
  allowTrails: boolean;
};

/**
 * Computes exact droplet budget driven by internal MAX AUTO graphics profile,
 * verified rain intensity, viewport size, and reduced-motion preference.
 */
export function resolveGlassDropsBudget(input: {
  mode: GlassDropsMode;
  weatherRainIntensity: number; // 0..1 from Precipitation Truth Engine
  graphicsProfile: InternalGraphicsProfile;
  animationMode: AnimationMode;
  prefersReducedMotion: boolean;
  isMobile: boolean;
  paused: boolean;
}): GlassDropsBudget {
  if (
    input.mode === "off" ||
    input.animationMode === "off" ||
    input.graphicsProfile === "FALLBACK"
  ) {
    return {
      active: false,
      animated: false,
      intensity: 0,
      staticCount: 0,
      movingCount: 0,
      maxDpr: 1,
      allowTrails: false,
    };
  }

  const intensity =
    input.mode === "on"
      ? Math.max(0.55, Math.min(1, input.weatherRainIntensity))
      : Math.max(0, Math.min(1, input.weatherRainIntensity));

  if (intensity < 0.08) {
    return {
      active: false,
      animated: false,
      intensity: 0,
      staticCount: 0,
      movingCount: 0,
      maxDpr: 1,
      allowTrails: false,
    };
  }

  const tierFactor =
    input.graphicsProfile === "MAXIMUM"
      ? 1.25
      : input.graphicsProfile === "HIGH"
      ? 1.0
      : input.graphicsProfile === "BALANCED"
      ? 0.72
      : 0.45; // LOW-POWER

  const mobileFactor = input.isMobile ? 0.58 : 1.0;
  const scale = tierFactor * mobileFactor * (0.55 + intensity * 0.65);

  const animated =
    !input.paused &&
    !input.prefersReducedMotion &&
    input.animationMode === "full";

  const staticCount = Math.max(8, Math.round(38 * scale));
  const movingCount = animated ? Math.max(4, Math.round(14 * scale)) : 0;
  const maxDpr =
    input.graphicsProfile === "MAXIMUM"
      ? 2
      : input.graphicsProfile === "HIGH"
      ? 1.5
      : input.graphicsProfile === "BALANCED"
      ? 1.25
      : 1;

  return {
    active: true,
    animated,
    intensity,
    staticCount,
    movingCount,
    maxDpr,
    allowTrails:
      animated &&
      !input.isMobile &&
      (input.graphicsProfile === "MAXIMUM" || input.graphicsProfile === "HIGH"),
  };
}
