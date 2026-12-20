"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import {
  evaluateCurrentPrecipitationTruth,
  evaluateForecastHourPreview,
  type PrecipitationTruthDecision,
} from "@/engines/precipitation-truth";
import { WeatherStateStabilityController } from "@/engines/precipitation-truth/stability";
import type { HourlyForecast, WeatherSnapshot } from "@/types/weather";

class LivePrecipitationTruthStore {
  private controller = new WeatherStateStabilityController();
  private listeners = new Set<() => void>();
  private snapshot: PrecipitationTruthDecision | null = null;
  private locationKey: string | null = null;

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    for (const l of this.listeners) l();
  }

  ingest(locationKey: string, decision: PrecipitationTruthDecision) {
    const prev = this.snapshot;
    const prevLoc = this.locationKey;
    const next = this.controller.ingest({ locationKey, decision });
    this.locationKey = locationKey;
    this.snapshot = next;
    if (next !== prev || locationKey !== prevLoc) {
      this.emit();
    }
  }

  checkExpiry() {
    const prev = this.snapshot;
    const next = this.controller.checkExpiry();
    if (next !== prev) {
      this.snapshot = next;
      this.emit();
    }
  }

  getSnapshotFor(locationKey: string): PrecipitationTruthDecision | null {
    return this.locationKey === locationKey ? this.snapshot : null;
  }
}

const liveTruthStore = new LivePrecipitationTruthStore();

/**
 * Returns the stabilized live precipitation truth decision for the active city
 * (never contaminated by forecast previews or stale cached rain).
 */
export function useLivePrecipitationTruth(
  weather: WeatherSnapshot | null | undefined
): PrecipitationTruthDecision | null {
  const locationKey = weather
    ? `${weather.location.latitude.toFixed(3)},${weather.location.longitude.toFixed(3)}`
    : "";

  const evidence = weather?.current.precipitationEvidence;
  const windSpeed = weather?.current.windSpeed ?? null;

  const rawTruth = useMemo(() => {
    if (!evidence) return null;
    return evaluateCurrentPrecipitationTruth({
      evidence,
      windSpeedKmh: windSpeed,
    });
  }, [evidence, windSpeed]);

  useEffect(() => {
    if (!rawTruth || !locationKey) return;
    liveTruthStore.ingest(locationKey, rawTruth);
  }, [locationKey, rawTruth]);

  useEffect(() => {
    if (!locationKey) return;
    const timer = window.setInterval(() => {
      liveTruthStore.checkExpiry();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [locationKey]);

  const stabilized = useSyncExternalStore(
    (cb) => liveTruthStore.subscribe(cb),
    () => (locationKey ? liveTruthStore.getSnapshotFor(locationKey) : null),
    () => null
  );

  return stabilized ?? rawTruth;
}

/**
 * Returns either a clearly labeled forecast-hour preview decision or the
 * stabilized live precipitation truth decision.
 */
export function useHeroPrecipitationTruth(
  weather: WeatherSnapshot,
  previewHour: HourlyForecast | null
): PrecipitationTruthDecision {
  const liveTruth = useLivePrecipitationTruth(weather);
  const previewTruth = useMemo(
    () => (previewHour ? evaluateForecastHourPreview(previewHour) : null),
    [previewHour]
  );

  if (previewTruth) return previewTruth;
  if (liveTruth) return liveTruth;
  return evaluateCurrentPrecipitationTruth({
    evidence: weather.current.precipitationEvidence,
    windSpeedKmh: weather.current.windSpeed,
  });
}
