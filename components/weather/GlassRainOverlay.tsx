"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  resolveGlassDropsBudget,
  type GlassDropsMode,
} from "@/engines/weather-scene/glassDrops";
import { usePrefersReducedMotion } from "@/hooks/useEnvironment";
import { useActiveGraphicsSpec } from "@/hooks/useGraphicsController";
import type { AnimationMode } from "@/types/weather";

type Bead = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  alpha: number;
  rot: number;
};

type Rivulet = {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  pauseTimer: number;
  trail: Array<{ x: number; y: number }>;
};

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function drawOrganicBead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;

  ctx.beginPath();
  ctx.ellipse(0.6, ry * 0.28, rx * 1.05, ry * 0.96, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(3, 8, 18, 0.36)";
  ctx.fill();

  const g = ctx.createRadialGradient(
    -rx * 0.25,
    -ry * 0.28,
    rx * 0.08,
    0,
    ry * 0.12,
    Math.max(rx, ry) * 1.15
  );
  g.addColorStop(0, "rgba(255, 255, 255, 0.52)");
  g.addColorStop(0.28, "rgba(180, 220, 255, 0.12)");
  g.addColorStop(0.75, "rgba(12, 24, 44, 0.14)");
  g.addColorStop(1, "rgba(210, 236, 255, 0.26)");

  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(-rx * 0.3, -ry * 0.32, rx * 0.22, ry * 0.14, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(rx * 0.1, ry * 0.48, rx * 0.36, ry * 0.12, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(215, 240, 255, 0.34)";
  ctx.fill();

  ctx.restore();
}

export function GlassRainOverlay({
  mode,
  rainIntensity,
  animationMode,
  paused,
}: {
  mode: GlassDropsMode;
  rainIntensity: number;
  animationMode: AnimationMode;
  paused: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spec = useActiveGraphicsSpec();
  const prefersReducedMotion = usePrefersReducedMotion();

  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check, { passive: true });
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    const onVis = () => setTabVisible(document.visibilityState !== "hidden");
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const budget = useMemo(
    () =>
      resolveGlassDropsBudget({
        mode,
        weatherRainIntensity: rainIntensity,
        graphicsProfile: spec.profile,
        animationMode,
        prefersReducedMotion,
        isMobile,
        paused,
      }),
    [mode, rainIntensity, spec.profile, animationMode, prefersReducedMotion, isMobile, paused]
  );

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !budget.active || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.02 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [budget.active]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !budget.active) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const rng = seededRand(8842);
    let width = canvas.clientWidth || 1000;
    let height = canvas.clientHeight || 420;
    let dpr = Math.min(window.devicePixelRatio || 1, budget.maxDpr);

    const beads: Bead[] = [];
    const rivulets: Rivulet[] = [];

    const seed = () => {
      beads.length = 0;
      rivulets.length = 0;

      for (let i = 0; i < budget.staticCount; i++) {
        const r = 1.6 + Math.pow(rng(), 2.8) * 6.4;
        const aspect = 0.88 + rng() * 0.42;
        const biasRight = rng() > 0.3;
        const x = biasRight ? width * (0.34 + rng() * 0.65) : rng() * width;
        beads.push({
          x,
          y: rng() * height,
          rx: r,
          ry: r * aspect,
          alpha: 0.28 + rng() * 0.42,
          rot: (rng() - 0.5) * 0.3,
        });
      }

      for (let i = 0; i < budget.movingCount; i++) {
        const r = 3.2 + rng() * 4.2;
        const x = width * (0.28 + rng() * 0.7);
        const y = rng() * height;
        rivulets.push({
          x,
          y,
          r,
          vy: 48 + rng() * 88 * (0.7 + budget.intensity * 0.6),
          phase: rng() * Math.PI * 2,
          pauseTimer: rng() * 1.4,
          trail: [
            { x, y: y - 14 },
            { x, y: y - 28 },
          ],
        });
      }
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      const sheen = ctx.createLinearGradient(0, 0, 0, 52);
      sheen.addColorStop(
        0,
        `rgba(210, 236, 255, ${(0.09 * budget.intensity).toFixed(3)})`
      );
      sheen.addColorStop(1, "rgba(210, 236, 255, 0)");
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, width, 52);

      for (let i = 0; i < beads.length; i++) {
        const b = beads[i]!;
        drawOrganicBead(ctx, b.x, b.y, b.rx, b.ry, b.rot, b.alpha);
      }

      for (let i = 0; i < rivulets.length; i++) {
        const rv = rivulets[i]!;
        if (rv.trail.length > 1) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(rv.x, rv.y - rv.r * 0.4);
          for (let j = rv.trail.length - 1; j >= 0; j--) {
            const pt = rv.trail[j]!;
            ctx.lineTo(pt.x, pt.y);
          }
          ctx.lineWidth = Math.max(1.1, rv.r * 0.34);
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.strokeStyle = "rgba(200, 230, 255, 0.2)";
          ctx.stroke();
          ctx.restore();
        }
        drawOrganicBead(ctx, rv.x, rv.y, rv.r * 0.9, rv.r * 1.28, 0, 0.78);
      }
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, budget.maxDpr);
      width = Math.max(1, canvas.clientWidth);
      height = Math.max(1, canvas.clientHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      render();
      canvas.dataset.dropsCount = String(beads.length + rivulets.length);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    if (!budget.animated || !inView || !tabVisible) {
      return () => ro.disconnect();
    }

    let rafId = 0;
    let lastMs = performance.now();
    let elapsed = 0;
    let trailAcc = 0;

    const tick = (nowMs: number) => {
      const dt = Math.min(0.04, (nowMs - lastMs) / 1000);
      lastMs = nowMs;
      elapsed += dt;
      trailAcc += dt;
      const emit = trailAcc >= 0.065;
      if (emit) trailAcc = 0;

      for (let i = 0; i < rivulets.length; i++) {
        const rv = rivulets[i]!;
        if (rv.pauseTimer > 0) {
          rv.pauseTimer -= dt;
          continue;
        }
        const surge = 0.55 + 0.65 * Math.abs(Math.sin(elapsed * 2.4 + rv.phase));
        rv.y += rv.vy * surge * dt;
        rv.x += Math.sin(elapsed * 1.8 + rv.phase) * 7 * dt;

        if (emit) {
          rv.trail.push({ x: rv.x, y: rv.y - rv.r * 0.4 });
          if (rv.trail.length > 16) rv.trail.shift();
        }

        if (rv.y - 24 > height) {
          rv.y = -20 - rng() * 40;
          rv.x = width * (0.28 + rng() * 0.7);
          rv.pauseTimer = rng() * 1.6;
          rv.trail.length = 0;
        }
      }

      render();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [budget, inView, tabVisible]);

  if (!budget.active) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-[8] overflow-hidden rounded-2xl"
      style={{ transform: "translateZ(0)", willChange: "transform" }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
