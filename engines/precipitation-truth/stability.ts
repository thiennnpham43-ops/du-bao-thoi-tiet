import { APP_CONFIG } from "@/config/app";
import {
  DRY_RAIN_VISUAL,
  type PrecipitationCategory,
  type PrecipitationTruthDecision,
} from "@/engines/precipitation-truth";

export type StabilityConfig = {
  /** Confirmations required before activating marginal drizzle (heavy/clear rain activates immediately) */
  marginalOnsetConfirmations: number;
  /** Confirmations required before clearing an active rain state to avoid flickering */
  clearConfirmations: number;
  /** Maximum lifetime (ms) of active rain state without fresh confirmation */
  evidenceExpiryMs: number;
};

export const DEFAULT_STABILITY_CONFIG: StabilityConfig = {
  marginalOnsetConfirmations: 2,
  clearConfirmations: 2,
  evidenceExpiryMs: APP_CONFIG.freshness.rainEvidenceExpiryMs,
};

export type StabilitySnapshot = {
  locationKey: string | null;
  activeDecision: PrecipitationTruthDecision | null;
  becameValidAtMs: number | null;
  expiresAtMs: number | null;
  lastSourceTimestampKey: string | null;
  duplicateResponsesIgnored: number;
  transitionsApplied: number;
  expiredCount: number;
};

/**
 * Deterministic state-transition controller separating precipitation evidence
 * ingestion from 3D particle simulation.
 *
 * Guarantees:
 * - Repeated identical cached payloads (same validTime + source) are ignored
 *   and never count as independent confirmation.
 * - Switching city immediately resets state with zero lingering rain bleed.
 * - Stale/expired rain evidence automatically clears active rain.
 * - Marginal drizzle flickering is damped via hysteresis while confirmed
 *   moderate/heavy rain activates immediately.
 */
export class WeatherStateStabilityController {
  private config: StabilityConfig;
  private locationKey: string | null = null;
  private activeDecision: PrecipitationTruthDecision | null = null;
  private becameValidAtMs: number | null = null;
  private expiresAtMs: number | null = null;
  private lastSourceKey: string | null = null;
  private pendingCategory: PrecipitationCategory | null = null;
  private pendingCount = 0;
  private duplicateIgnored = 0;
  private transitionsApplied = 0;
  private expiredCount = 0;

  constructor(config: Partial<StabilityConfig> = {}) {
    this.config = { ...DEFAULT_STABILITY_CONFIG, ...config };
  }

  reset(locationKey: string | null = null): void {
    this.locationKey = locationKey;
    this.activeDecision = null;
    this.becameValidAtMs = null;
    this.expiresAtMs = null;
    this.lastSourceKey = null;
    this.pendingCategory = null;
    this.pendingCount = 0;
  }

  /**
   * Checks expiry independently of API polling so stale cached rain cannot
   * persist indefinitely when network updates stop arriving.
   */
  checkExpiry(nowMs: number = Date.now()): PrecipitationTruthDecision | null {
    if (
      this.activeDecision &&
      this.expiresAtMs !== null &&
      nowMs > this.expiresAtMs &&
      (this.activeDecision.isRainingVisually || this.activeDecision.isSnowingVisually)
    ) {
      this.expiredCount += 1;
      this.activeDecision = {
        ...this.activeDecision,
        isRainingVisually: false,
        isSnowingVisually: false,
        category: "stale",
        freshness: "stale",
        sceneState: "overcast",
        rainVisual: { ...DRY_RAIN_VISUAL },
        snowIntensity: 0,
        hasLightning: false,
        provenanceLabel: {
          vi: "Dữ liệu mưa đã hết hiệu lực — tự động dừng",
          en: "Rain evidence expired — simulation paused",
        },
      };
      this.becameValidAtMs = nowMs;
      this.expiresAtMs = null;
    }
    return this.activeDecision;
  }

  ingest(params: {
    locationKey: string;
    decision: PrecipitationTruthDecision;
    nowMs?: number;
  }): PrecipitationTruthDecision {
    const nowMs = params.nowMs ?? Date.now();
    const { locationKey, decision } = params;

    // 1. City switched -> immediate hard reset (zero cross-city rain bleed)
    if (this.locationKey !== locationKey) {
      this.reset(locationKey);
      this.locationKey = locationKey;
      this.activeDecision = decision;
      this.becameValidAtMs = nowMs;
      this.expiresAtMs =
        decision.freshness === "fresh" ? nowMs + this.config.evidenceExpiryMs : null;
      this.lastSourceKey = `${decision.source}|${decision.validTime}|${decision.isForecastPreview}`;
      this.transitionsApplied += 1;
      return decision;
    }

    // 2. Forecast previews always apply immediately without affecting live dedupe history
    if (decision.isForecastPreview) {
      this.activeDecision = decision;
      this.becameValidAtMs = nowMs;
      this.expiresAtMs = null;
      this.lastSourceKey = `${decision.source}|${decision.validTime}|preview`;
      return decision;
    }

    // 3. Deduplicate repeated identical cached responses
    const sourceKey = `${decision.source}|${decision.validTime}|live`;
    if (this.activeDecision && sourceKey === this.lastSourceKey && decision.freshness === this.activeDecision.freshness) {
      this.duplicateIgnored += 1;
      return this.checkExpiry(nowMs) ?? this.activeDecision;
    }
    this.lastSourceKey = sourceKey;

    // 4. First live decision or explicit stale/missing invalidation applies immediately
    if (
      !this.activeDecision ||
      this.activeDecision.isForecastPreview ||
      decision.freshness !== "fresh"
    ) {
      this.activeDecision = decision;
      this.becameValidAtMs = nowMs;
      this.expiresAtMs =
        decision.freshness === "fresh" ? nowMs + this.config.evidenceExpiryMs : null;
      this.pendingCategory = null;
      this.pendingCount = 0;
      this.transitionsApplied += 1;
      return decision;
    }

    const current = this.activeDecision;

    // 5. Same wet/dry & category -> refresh expiry without resetting scene
    if (
      current.category === decision.category &&
      current.isRainingVisually === decision.isRainingVisually &&
      current.isSnowingVisually === decision.isSnowingVisually
    ) {
      this.activeDecision = decision;
      this.expiresAtMs = nowMs + this.config.evidenceExpiryMs;
      this.pendingCategory = null;
      this.pendingCount = 0;
      return decision;
    }

    // 6. Determine required confirmations (hysteresis)
    const isStrongOnset =
      decision.category === "light_rain" ||
      decision.category === "moderate_rain" ||
      decision.category === "heavy_rain" ||
      decision.category === "intense_showers" ||
      decision.category === "snow" ||
      decision.category === "mixed" ||
      decision.hasLightning;

    let needed = 1;
    if (!current.isRainingVisually && decision.category === "very_light_drizzle") {
      needed = this.config.marginalOnsetConfirmations;
    } else if (current.isRainingVisually && !decision.isRainingVisually && !decision.isSnowingVisually) {
      // Clear immediately if provider explicitly reports 0.0 mm in a fresh interval AND clear/mostly_clear sky
      const clearSky =
        decision.sceneState === "clear" || decision.sceneState === "mostly_clear";
      needed = clearSky ? 1 : this.config.clearConfirmations;
    } else if (isStrongOnset) {
      needed = 1;
    }

    if (needed <= 1) {
      this.activeDecision = decision;
      this.becameValidAtMs = nowMs;
      this.expiresAtMs = nowMs + this.config.evidenceExpiryMs;
      this.pendingCategory = null;
      this.pendingCount = 0;
      this.transitionsApplied += 1;
      return decision;
    }

    if (this.pendingCategory === decision.category) {
      this.pendingCount += 1;
    } else {
      this.pendingCategory = decision.category;
      this.pendingCount = 1;
    }

    if (this.pendingCount >= needed) {
      this.activeDecision = decision;
      this.becameValidAtMs = nowMs;
      this.expiresAtMs = nowMs + this.config.evidenceExpiryMs;
      this.pendingCategory = null;
      this.pendingCount = 0;
      this.transitionsApplied += 1;
      return decision;
    }

    // Hold previous stable visual state until hysteresis threshold is met
    return current;
  }

  getSnapshot(): StabilitySnapshot {
    return {
      locationKey: this.locationKey,
      activeDecision: this.activeDecision,
      becameValidAtMs: this.becameValidAtMs,
      expiresAtMs: this.expiresAtMs,
      lastSourceTimestampKey: this.lastSourceKey,
      duplicateResponsesIgnored: this.duplicateIgnored,
      transitionsApplied: this.transitionsApplied,
      expiredCount: this.expiredCount,
    };
  }
}
