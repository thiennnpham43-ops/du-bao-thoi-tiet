"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  getGraphicsController,
  GRAPHICS_PROFILE_SPECS,
  type GraphicsDiagnostics,
  type GraphicsProfileSpec,
} from "@/engines/graphics/controller";

const SSR_DIAGNOSTICS: GraphicsDiagnostics = {
  currentProfile: "FALLBACK",
  targetProfile: "FALLBACK",
  initialProfile: "FALLBACK",
  avgFrameMs: null,
  avgFps: null,
  sampleCount: 0,
  activeSceneCount: 0,
  tabVisible: true,
  degradationReason: null,
  capabilities: {
    webgl2Available: false,
    webgl1Available: false,
    webgpuAvailable: false,
    maxTextureSize: 0,
    floatTexturesSupported: false,
    shaderCompileOk: false,
    devicePixelRatio: 1,
    viewportWidth: 1440,
    viewportHeight: 900,
    hardwareConcurrency: 4,
    deviceMemoryGb: null,
    isMobileViewport: false,
    prefersReducedMotion: false,
    rendererName: "ssr",
  },
  lastTransitionAtMs: null,
  transitions: [],
};

export function useGraphicsDiagnostics(): GraphicsDiagnostics {
  const controller = getGraphicsController();

  useEffect(() => {
    const onVis = () =>
      controller.setTabVisible(document.visibilityState !== "hidden");
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [controller]);

  return useSyncExternalStore(
    (cb) => controller.subscribe(cb),
    () => controller.getDiagnostics(),
    () => SSR_DIAGNOSTICS
  );
}

export function useActiveGraphicsSpec(): GraphicsProfileSpec {
  const diag = useGraphicsDiagnostics();
  return GRAPHICS_PROFILE_SPECS[diag.currentProfile];
}
