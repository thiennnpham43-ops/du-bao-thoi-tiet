"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState } from "react";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { getGraphicsController } from "@/engines/graphics/controller";
import { FallbackScene2D } from "@/engines/weather-scene/FallbackScene2D";
import type { AtmosphericSceneParams } from "@/engines/weather-scene/params";
import { useHasHydrated, usePrefersReducedMotion } from "@/hooks/useEnvironment";
import { useActiveGraphicsSpec } from "@/hooks/useGraphicsController";
import type { AnimationMode } from "@/types/weather";

const DynamicAtmosphericCanvas = dynamic(
  () =>
    import("@/engines/weather-scene/AtmosphericCanvas").then(
      (mod) => mod.AtmosphericCanvas
    ),
  { ssr: false }
);

export function AtmosphericHeroScene({
  params,
  animationMode,
  lightningEnabled,
  exploreMode,
  paused,
  onWebglFallback,
}: {
  params: AtmosphericSceneParams;
  animationMode: AnimationMode;
  lightningEnabled: boolean;
  exploreMode: boolean;
  paused: boolean;
  onWebglFallback?: (lost: boolean) => void;
}) {
  const hydrated = useHasHydrated();
  const reducedMotion = usePrefersReducedMotion();
  const spec = useActiveGraphicsSpec();
  const sceneId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const [inView, setInView] = useState(true);
  const [tabHidden, setTabHidden] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);

  // Register active scene lifecycle with centralized MaxAutoGraphicsController
  useEffect(() => {
    if (!hydrated || !spec.useWebGL) return;
    return getGraphicsController().registerScene(`hero-${sceneId}`);
  }, [hydrated, spec.useWebGL, sceneId]);

  useEffect(() => {
    const onVis = () => setTabHidden(document.visibilityState === "hidden");
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.02 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const effectiveUse2D =
    !hydrated || !spec.useWebGL || animationMode === "off";

  const hidden = tabHidden || !inView;
  const effectivePaused =
    paused || reducedMotion || animationMode === "reduced";

  const allowLightning =
    lightningEnabled &&
    !reducedMotion &&
    animationMode === "full" &&
    !effectivePaused &&
    !hidden;

  const handleFatal = (reason: string) => {
    getGraphicsController().reportFatalRendererFailure(reason);
    onWebglFallback?.(true);
  };

  if (effectiveUse2D) {
    return (
      <div ref={containerRef} className="absolute inset-0" data-graphics-profile={spec.profile}>
        <FallbackScene2D params={params} />
      </div>
    );
  }

  return (
    <ErrorBoundary
      fallback={<FallbackScene2D params={params} />}
      onError={(err) => handleFatal(err.message || "3D scene error")}
    >
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full overflow-hidden"
        data-graphics-profile={spec.profile}
        data-rain-state={params.state}
      >
        {!canvasReady ? <FallbackScene2D params={params} /> : null}
        <div className="absolute inset-0 h-full w-full [&>div]:!h-full [&>div]:!w-full [&_canvas]:!h-full [&_canvas]:!w-full">
          <DynamicAtmosphericCanvas
            params={params}
            spec={spec}
            exploreMode={exploreMode}
            paused={effectivePaused}
            hidden={hidden}
            allowLightning={allowLightning}
            onContextLost={handleFatal}
            onReady={() => setCanvasReady(true)}
          />
        </div>
      </div>
    </ErrorBoundary>
  );
}
