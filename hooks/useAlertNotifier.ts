"use client";

import { useEffect } from "react";
import { generateWeatherInsights } from "@/engines/insight-engine";
import { useAirQualityQuery, useWeatherQuery } from "@/hooks/useWeatherData";
import { useAtmosStore } from "@/stores/useAtmosStore";

const COOLDOWN_KEY = "atmos-alert-cooldown-v1";
const COOLDOWN_MS = 3 * 60 * 60 * 1000; // 3 hours per rule

export function triggerTestBrowserNotification(
  title: string,
  body: string
): "sent" | "denied" | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission !== "granted") return "denied";
  try {
    new Notification(title, {
      body,
      icon: "/icons/icon-192.png",
      tag: "atmos-test-alert",
    });
    return "sent";
  } catch {
    return "unsupported";
  }
}

/**
 * Evaluates live weather alerts while ATMOS is open and fires deduplicated
 * browser notifications when the user explicitly opts in via Settings.
 */
export function AlertNotifier() {
  const enabled = useAtmosStore((s) => s.browserAlertsEnabled);
  const currentLocation = useAtmosStore((s) => s.currentLocation);
  const thresholds = useAtmosStore((s) => s.thresholds);
  const locale = useAtmosStore((s) => s.locale);

  const { data: weather } = useWeatherQuery(enabled ? currentLocation : null, 2);
  const { data: aq } = useAirQualityQuery(enabled ? currentLocation : null);

  useEffect(() => {
    if (!enabled || !weather) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;

    const insights = generateWeatherInsights({
      weather,
      airQuality: aq?.current ?? null,
      thresholds,
      locale,
    }).filter((i) => i.severity === "warning");

    if (insights.length === 0) return;

    let sentMap: Record<string, number> = {};
    try {
      sentMap = JSON.parse(localStorage.getItem(COOLDOWN_KEY) ?? "{}") as Record<
        string,
        number
      >;
    } catch {
      sentMap = {};
    }

    const now = Date.now();
    let changed = false;
    for (const item of insights.slice(0, 2)) {
      const key = `${currentLocation.id}:${item.ruleId}`;
      const last = sentMap[key] ?? 0;
      if (now - last < COOLDOWN_MS) continue;
      try {
        new Notification(`ATMOS · ${currentLocation.name}`, {
          body: `${item.title} — ${item.description}`,
          icon: "/icons/icon-192.png",
          tag: key,
        });
        sentMap[key] = now;
        changed = true;
      } catch {
        // Ignore browser notification restrictions
      }
    }

    if (changed) {
      try {
        localStorage.setItem(COOLDOWN_KEY, JSON.stringify(sentMap));
      } catch {
        // Ignore storage error
      }
    }
  }, [enabled, weather, aq, thresholds, locale, currentLocation]);

  return null;
}
