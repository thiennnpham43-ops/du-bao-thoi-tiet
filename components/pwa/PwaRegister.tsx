"use client";

import { useEffect } from "react";

/**
 * Registers the ATMOS PWA service worker in production browsers only.
 */
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Ignore registration failures in restricted webviews
    });
  }, []);

  return null;
}
