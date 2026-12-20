import type { MultiModelComparison } from "@/services/models-provider";

const STORAGE_KEY = "atmos-forecast-log-v1";
const MAX_SNAPSHOTS = 60;
const CURRENT_SCHEMA_VERSION = 2;

export type ForecastLogSnapshot = {
  schemaVersion?: number;
  locationKey: string;
  locationName: string;
  issuedDate: string; // YYYY-MM-DD
  issuedAt: string;
  referenceSource?: "era5-reanalysis";
  models: Array<{
    id: string;
    label: string;
    daily: Array<{
      date: string;
      tempMin: number | null;
      tempMax: number | null;
      precipSum: number | null;
    }>;
  }>;
};

export type VerificationScoreRow = {
  modelId: string;
  label: string;
  samples: number;
  tempMaxMaeC: number | null;
  tempMinMaeC: number | null;
  /** Signed mean bias (forecast - observed): positive = warm bias, negative = cold bias */
  tempMaxBiasC: number | null;
  tempMinBiasC: number | null;
  rainHits: number;
  rainTotal: number;
  rainHitRatePct: number | null;
  minLeadDays: number | null;
  maxLeadDays: number | null;
};

function daysBetweenIsoDates(startIso: string, endIso: string): number | null {
  const s = Date.parse(`${startIso}T00:00:00Z`);
  const e = Date.parse(`${endIso}T00:00:00Z`);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return null;
  return Math.round((e - s) / 86_400_000);
}

function isValidSnapshot(item: unknown): item is ForecastLogSnapshot {
  if (!item || typeof item !== "object") return false;
  const s = item as Partial<ForecastLogSnapshot>;
  return (
    typeof s.locationKey === "string" &&
    typeof s.locationName === "string" &&
    typeof s.issuedDate === "string" &&
    Array.isArray(s.models)
  );
}

export function loadForecastLog(): ForecastLogSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    // Backward-compatible validation for v1 and v2 snapshots
    return parsed.filter(isValidSnapshot).map((snap) => ({
      ...snap,
      schemaVersion: snap.schemaVersion ?? 1,
      referenceSource: snap.referenceSource ?? "era5-reanalysis",
    }));
  } catch {
    return [];
  }
}

export function recordForecastSnapshot(params: {
  locationKey: string;
  locationName: string;
  comparison: MultiModelComparison;
}): ForecastLogSnapshot[] {
  if (typeof window === "undefined") return [];
  const issuedDate =
    params.comparison.models[0]?.daily[0]?.date ?? new Date().toISOString().slice(0, 10);
  const existing = loadForecastLog();

  // Keep one snapshot per (locationKey, issuedDate) to prevent duplicate bloat
  const filtered = existing.filter(
    (item) => !(item.locationKey === params.locationKey && item.issuedDate === issuedDate)
  );
  const next: ForecastLogSnapshot[] = [
    {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      locationKey: params.locationKey,
      locationName: params.locationName,
      issuedDate,
      issuedAt: new Date().toISOString(),
      referenceSource: "era5-reanalysis" as const,
      models: params.comparison.models.map((m) => ({
        id: m.id,
        label: m.label,
        daily: m.daily.slice(0, 7),
      })),
    },
    ...filtered,
  ].slice(0, MAX_SNAPSHOTS);

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage quota full — silently skip
  }
  return next;
}

/**
 * Scores logged past forecast predictions against actual ERA5 reanalysis days
 * (`tempMin`, `tempMax`, `precipitationSum`). Computes MAE, signed mean bias,
 * rain hit rate, and lead-day bounds. Never invents scores when samples = 0.
 */
export function evaluateForecastAccuracy(params: {
  snapshots: ForecastLogSnapshot[];
  locationKey: string;
  observedDaily: Array<{
    date: string;
    tempMin: number | null;
    tempMax: number | null;
    precipitationSum: number | null;
  }>;
}): VerificationScoreRow[] {
  const obsByDate = new Map(params.observedDaily.map((d) => [d.date, d]));
  const accum = new Map<
    string,
    {
      label: string;
      maxAbsErrSum: number;
      maxBiasSum: number;
      maxErrCount: number;
      minAbsErrSum: number;
      minBiasSum: number;
      minErrCount: number;
      rainHits: number;
      rainTotal: number;
      minLeadDays: number | null;
      maxLeadDays: number | null;
    }
  >();

  for (const snap of params.snapshots) {
    if (snap.locationKey !== params.locationKey) continue;
    for (const model of snap.models) {
      let bucket = accum.get(model.id);
      if (!bucket) {
        bucket = {
          label: model.label,
          maxAbsErrSum: 0,
          maxBiasSum: 0,
          maxErrCount: 0,
          minAbsErrSum: 0,
          minBiasSum: 0,
          minErrCount: 0,
          rainHits: 0,
          rainTotal: 0,
          minLeadDays: null,
          maxLeadDays: null,
        };
        accum.set(model.id, bucket);
      }
      for (const pred of model.daily) {
        // Only score true future forecast leads (target date strictly after issued date)
        if (pred.date <= snap.issuedDate) continue;
        const actual = obsByDate.get(pred.date);
        if (!actual) continue;

        const lead = daysBetweenIsoDates(snap.issuedDate, pred.date);
        if (lead !== null && lead >= 1) {
          bucket.minLeadDays =
            bucket.minLeadDays === null ? lead : Math.min(bucket.minLeadDays, lead);
          bucket.maxLeadDays =
            bucket.maxLeadDays === null ? lead : Math.max(bucket.maxLeadDays, lead);
        }

        if (pred.tempMax !== null && actual.tempMax !== null) {
          const diff = pred.tempMax - actual.tempMax;
          bucket.maxAbsErrSum += Math.abs(diff);
          bucket.maxBiasSum += diff;
          bucket.maxErrCount += 1;
        }
        if (pred.tempMin !== null && actual.tempMin !== null) {
          const diff = pred.tempMin - actual.tempMin;
          bucket.minAbsErrSum += Math.abs(diff);
          bucket.minBiasSum += diff;
          bucket.minErrCount += 1;
        }
        if (pred.precipSum !== null && actual.precipitationSum !== null) {
          const predWet = pred.precipSum >= 0.5;
          const actualWet = actual.precipitationSum >= 0.5;
          if (predWet === actualWet) bucket.rainHits += 1;
          bucket.rainTotal += 1;
        }
      }
    }
  }

  return Array.from(accum.entries()).map(([modelId, b]) => ({
    modelId,
    label: b.label,
    samples: Math.max(b.maxErrCount, b.minErrCount, b.rainTotal),
    tempMaxMaeC:
      b.maxErrCount > 0 ? Number((b.maxAbsErrSum / b.maxErrCount).toFixed(2)) : null,
    tempMinMaeC:
      b.minErrCount > 0 ? Number((b.minAbsErrSum / b.minErrCount).toFixed(2)) : null,
    tempMaxBiasC:
      b.maxErrCount > 0 ? Number((b.maxBiasSum / b.maxErrCount).toFixed(2)) : null,
    tempMinBiasC:
      b.minErrCount > 0 ? Number((b.minBiasSum / b.minErrCount).toFixed(2)) : null,
    rainHits: b.rainHits,
    rainTotal: b.rainTotal,
    rainHitRatePct:
      b.rainTotal > 0 ? Math.round((b.rainHits / b.rainTotal) * 100) : null,
    minLeadDays: b.minLeadDays,
    maxLeadDays: b.maxLeadDays,
  }));
}
