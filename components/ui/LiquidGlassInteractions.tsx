"use client";

import { useEffect } from "react";
import { usePrefersReducedMotion } from "@/hooks/useEnvironment";
import { useAtmosStore } from "@/stores/useAtmosStore";

/**
 * Adds a lightweight iPhone-style liquid glass tap ripple whenever the user
 * clicks a button, nav link, or interactive control. Respects reduced motion.
 */
export function LiquidGlassInteractions() {
  const reduced = usePrefersReducedMotion();
  const animationMode = useAtmosStore((s) => s.animationMode);

  useEffect(() => {
    if (reduced || animationMode === "off" || animationMode === "reduced") return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const control = target?.closest("button, a, [role='button']");
      if (!control || (control as HTMLButtonElement).disabled) return;

      const rect = control.getBoundingClientRect();
      const size = Math.max(36, Math.min(110, Math.max(rect.width, rect.height) * 0.9));

      const ripple = document.createElement("span");
      ripple.className = "atmos-tap-ripple";
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX}px`;
      ripple.style.top = `${e.clientY}px`;
      document.body.appendChild(ripple);

      window.setTimeout(() => {
        ripple.remove();
      }, 480);
    };

    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [reduced, animationMode]);

  return null;
}
