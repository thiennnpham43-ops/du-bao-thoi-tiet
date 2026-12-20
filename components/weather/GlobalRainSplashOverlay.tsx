"use client";

import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/useEnvironment";
import { useActiveGraphicsSpec } from "@/hooks/useGraphicsController";
import { useLivePrecipitationTruth } from "@/hooks/usePrecipitationTruth";
import { useWeatherQuery } from "@/hooks/useWeatherData";
import { useAtmosStore } from "@/stores/useAtmosStore";

type TargetSurface = {
  left: number;
  right: number;
  top: number;
};

type FallingDrop = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  alpha: number;
};

type SplashSpark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
};

type SurfaceRipple = {
  x: number;
  y: number;
  w: number;
  life: number;
  maxLife: number;
};

/**
 * Full-viewport lightweight 2D Canvas that makes fine rain streaks collide
 * and splash off visible UI panels/buttons strictly when live verified rain
 * is active (or explicitly previewed via `Kính: Bật`).
 * Driven by MAX AUTO graphics profile and PrecipitationTruthDecision.
 */
export function GlobalRainSplashOverlay() {
  const mode = useAtmosStore((s) => s.glassDropsMode);
  const animationMode = useAtmosStore((s) => s.animationMode);
  const scenePaused = useAtmosStore((s) => s.scenePaused);
  const currentLocation = useAtmosStore((s) => s.currentLocation);

  const spec = useActiveGraphicsSpec();
  const prefersReducedMotion = usePrefersReducedMotion();
  const { data: weather } = useWeatherQuery(currentLocation, 1);
  const truth = useLivePrecipitationTruth(weather);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tabVisible, setTabVisible] = useState(true);

  useEffect(() => {
    const onVis = () => setTabVisible(document.visibilityState !== "hidden");
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const verifiedRainIntensity =
    truth && truth.isRainingVisually && truth.freshness === "fresh"
      ? truth.rainVisual.intensity
      : 0;
  const windInfluence = truth?.rainVisual.windInfluence ?? 0.25;

  const active =
    mode !== "off" &&
    animationMode === "full" &&
    !prefersReducedMotion &&
    spec.maxSplashDrops > 0 &&
    !scenePaused &&
    (mode === "on" || verifiedRainIntensity >= 0.14);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active || !tabVisible) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const maxDpr = spec.profile === "MAXIMUM" ? 1.5 : 1.25;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    const intensity =
      mode === "on"
        ? Math.max(0.55, verifiedRainIntensity)
        : verifiedRainIntensity;
    const isMobile = width < 768;
    const dropCount = isMobile
      ? Math.min(20, spec.maxSplashDrops)
      : spec.maxSplashDrops;

    let targets: TargetSurface[] = [];
    const drops: FallingDrop[] = [];
    const sparks: SplashSpark[] = [];
    const ripples: SurfaceRipple[] = [];

    const scanTargets = () => {
      const nodes = document.querySelectorAll<HTMLElement>(
        ".atmos-panel, main button, header button"
      );
      const next: TargetSurface[] = [];
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i]!;
        const r = el.getBoundingClientRect();
        if (r.width < 44 || r.height < 26) continue;
        if (r.top < 36 || r.top > height - 16) continue;
        if (r.right < 0 || r.left > width) continue;
        next.push({ left: r.left + 6, right: r.right - 6, top: r.top });
        if (next.length >= 36) break;
      }
      targets = next;
    };

    const windVxBase = -(35 + windInfluence * 145);

    const spawnDrop = (startRandomY = false): FallingDrop => ({
      x: Math.random() * (width + 180) - 40,
      y: startRandomY ? Math.random() * height : -24 - Math.random() * 140,
      vx: windVxBase - Math.random() * 28,
      vy: 480 + Math.random() * 260 * (0.7 + intensity * 0.5),
      len: 14 + Math.random() * 16,
      alpha: 0.16 + Math.random() * 0.24,
    });

    const emitSplash = (x: number, y: number) => {
      if (sparks.length < 110) {
        const count = 3 + Math.floor(Math.random() * 2);
        for (let i = 0; i < count; i++) {
          sparks.push({
            x,
            y,
            vx: (Math.random() - 0.5) * 110,
            vy: -55 - Math.random() * 85,
            r: 0.9 + Math.random() * 1.1,
            life: 0,
            maxLife: 0.26 + Math.random() * 0.18,
          });
        }
      }
      if (ripples.length < 28) {
        ripples.push({ x, y, w: 5 + Math.random() * 5, life: 0, maxLife: 0.3 });
      }
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scanTargets();
    };

    resize();
    for (let i = 0; i < dropCount; i++) drops.push(spawnDrop(true));
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("scroll", scanTargets, { passive: true });
    const scanTimer = window.setInterval(scanTargets, 700);

    let rafId = 0;
    let lastMs = performance.now();

    const tick = (nowMs: number) => {
      const dt = Math.min(0.04, (nowMs - lastMs) / 1000);
      lastMs = nowMs;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < drops.length; i++) {
        const d = drops[i]!;
        const prevY = d.y;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        let hit = false;
        if (d.y > 54) {
          for (let j = 0; j < targets.length; j++) {
            const t = targets[j]!;
            if (prevY <= t.top && d.y >= t.top && d.x >= t.left && d.x <= t.right) {
              if (Math.random() < 0.65) {
                emitSplash(d.x, t.top);
                drops[i] = spawnDrop(false);
                hit = true;
                break;
              }
            }
          }
        }
        if (hit) continue;

        if (d.y > height + 30 || d.x < -80) {
          drops[i] = spawnDrop(false);
          continue;
        }

        const inv = 1 / Math.max(1, Math.hypot(d.vx, d.vy));
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.vx * inv * d.len, d.y - d.vy * inv * d.len);
        ctx.strokeStyle = `rgba(198, 228, 255, ${d.alpha.toFixed(2)})`;
        ctx.lineWidth = 1;
        ctx.lineCap = "round";
        ctx.stroke();
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i]!;
        rp.life += dt;
        if (rp.life >= rp.maxLife) {
          ripples.splice(i, 1);
          continue;
        }
        const p = rp.life / rp.maxLife;
        const half = rp.w + p * 16;
        ctx.beginPath();
        ctx.moveTo(rp.x - half, rp.y);
        ctx.lineTo(rp.x + half, rp.y);
        ctx.strokeStyle = `rgba(224, 244, 255, ${((1 - p) * 0.55).toFixed(2)})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i]!;
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.vy += 420 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(220, 242, 255, ${((1 - sp.life / sp.maxLife) * 0.78).toFixed(2)})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(tick);
    };

    canvas.dataset.splashTargets = String(targets.length);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", scanTargets);
      window.clearInterval(scanTimer);
    };
  }, [active, tabVisible, mode, spec.profile, spec.maxSplashDrops, verifiedRainIntensity, windInfluence]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 h-full w-full"
    />
  );
}
