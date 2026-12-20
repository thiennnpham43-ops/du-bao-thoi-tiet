"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { isWebGLAvailable } from "@/engines/weather-scene/params";

const emptySubscribe = () => () => {};
let cachedWebGL: boolean | null = null;

function getWebGLSnapshot(): boolean {
  if (cachedWebGL === null) {
    cachedWebGL = isWebGLAvailable();
  }
  return cachedWebGL;
}

/**
 * SSR-safe WebGL capability hook without triggering cascading effect setState.
 * Returns `null` on server / pre-hydration and boolean on client.
 */
export function useWebGLSupport(): boolean | null {
  return useSyncExternalStore(
    emptySubscribe,
    getWebGLSnapshot,
    () => null
  );
}

export function useHasHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return reduced;
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return online;
}

export function useDebouncedValue<T>(value: T, delayMs = 280): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}
