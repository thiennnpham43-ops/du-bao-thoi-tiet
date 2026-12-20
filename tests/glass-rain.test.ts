import { describe, expect, it } from "vitest";
import { resolveGlassDropsBudget } from "@/engines/weather-scene/glassDrops";

describe("Glass raindrop performance budget (MAX AUTO profile-driven)", () => {
  it("disables completely on dry days in auto mode (0% GPU/CPU waste)", () => {
    const budget = resolveGlassDropsBudget({
      mode: "auto",
      weatherRainIntensity: 0,
      graphicsProfile: "MAXIMUM",
      animationMode: "full",
      prefersReducedMotion: false,
      isMobile: false,
      paused: false,
    });
    expect(budget.active).toBe(false);
    expect(budget.animated).toBe(false);
  });

  it("enables preview droplets when user picks 'on' even on dry days", () => {
    const budget = resolveGlassDropsBudget({
      mode: "on",
      weatherRainIntensity: 0,
      graphicsProfile: "HIGH",
      animationMode: "full",
      prefersReducedMotion: false,
      isMobile: false,
      paused: false,
    });
    expect(budget.active).toBe(true);
    expect(budget.animated).toBe(true);
    expect(budget.staticCount).toBeGreaterThan(0);
    expect(budget.movingCount).toBeGreaterThan(0);
  });

  it("scales down counts on mobile and disables animation on reduced-motion", () => {
    const desktop = resolveGlassDropsBudget({
      mode: "on",
      weatherRainIntensity: 0.8,
      graphicsProfile: "MAXIMUM",
      animationMode: "full",
      prefersReducedMotion: false,
      isMobile: false,
      paused: false,
    });
    const mobileReduced = resolveGlassDropsBudget({
      mode: "on",
      weatherRainIntensity: 0.8,
      graphicsProfile: "LOW-POWER",
      animationMode: "full",
      prefersReducedMotion: true,
      isMobile: true,
      paused: false,
    });
    expect(mobileReduced.staticCount).toBeLessThan(desktop.staticCount);
    expect(mobileReduced.animated).toBe(false);
    expect(mobileReduced.movingCount).toBe(0);
  });

  it("turns off entirely in FALLBACK graphics profile or off mode", () => {
    const fallback = resolveGlassDropsBudget({
      mode: "on",
      weatherRainIntensity: 1,
      graphicsProfile: "FALLBACK",
      animationMode: "full",
      prefersReducedMotion: false,
      isMobile: false,
      paused: false,
    });
    expect(fallback.active).toBe(false);
  });
});
