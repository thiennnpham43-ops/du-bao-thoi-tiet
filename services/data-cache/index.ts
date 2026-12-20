import { APP_CONFIG } from "@/config/app";
import { roundCoord } from "@/lib/calculations/units";
import type { ApiErrorCode } from "@/types/weather";

export class ServiceError extends Error {
  code: ApiErrorCode;
  status: number;
  retryable: boolean;

  constructor(
    code: ApiErrorCode,
    message: string,
    status = 502,
    retryable = false
  ) {
    super(message);
    this.name = "ServiceError";
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

type CacheEntry<T> = {
  value: T;
  createdAt: number;
  expiresAt: number;
  staleUntil: number;
};

/**
 * Optional Upstash Redis REST adapter for shared persistent caching across
 * Vercel serverless instances. Activates automatically when both env vars exist.
 */
function getRedisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

async function redisGet<T>(key: string): Promise<CacheEntry<T> | null> {
  const cfg = getRedisConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${cfg.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { result?: string | null };
    if (!body.result) return null;
    return JSON.parse(body.result) as CacheEntry<T>;
  } catch {
    return null;
  }
}

async function redisSet<T>(
  key: string,
  entry: CacheEntry<T>,
  ttlSeconds: number
): Promise<void> {
  const cfg = getRedisConfig();
  if (!cfg) return;
  try {
    const payload = JSON.stringify(entry);
    await fetch(
      `${cfg.url}/set/${encodeURIComponent(key)}/${encodeURIComponent(payload)}/ex/${Math.max(60, Math.round(ttlSeconds))}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${cfg.token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(1500),
      }
    );
  } catch {
    // Non-fatal: local memory cache remains active
  }
}

export function isSharedRedisConfigured(): boolean {
  return getRedisConfig() !== null;
}

class MemoryCache {
  private map = new Map<string, CacheEntry<unknown>>();
  private inflight = new Map<string, Promise<unknown>>();
  private maxEntries: number;

  constructor(maxEntries = 240) {
    this.maxEntries = maxEntries;
  }

  get<T>(key: string, now = Date.now()): {
    status: "hit" | "stale" | "miss";
    entry?: CacheEntry<T>;
  } {
    const entry = this.map.get(key) as CacheEntry<T> | undefined;
    if (!entry) return { status: "miss" };

    this.map.delete(key);
    this.map.set(key, entry);

    if (now < entry.expiresAt) return { status: "hit", entry };
    if (now < entry.staleUntil) return { status: "stale", entry };
    this.map.delete(key);
    return { status: "miss" };
  }

  set<T>(key: string, value: T, ttlMs: number, staleExtraMs = ttlMs * 3): CacheEntry<T> {
    const now = Date.now();
    if (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) {
        this.map.delete(oldestKey);
      }
    }
    const entry: CacheEntry<T> = {
      value,
      createdAt: now,
      expiresAt: now + ttlMs,
      staleUntil: now + ttlMs + staleExtraMs,
    };
    this.map.set(key, entry);
    return entry;
  }

  async dedupe<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const existing = this.inflight.get(key) as Promise<T> | undefined;
    if (existing) return existing;
    const promise = fn().finally(() => {
      this.inflight.delete(key);
    });
    this.inflight.set(key, promise);
    return promise;
  }

  clear(): void {
    this.map.clear();
  }
}

export const serverCache = new MemoryCache(280);

export function buildCacheKey(params: {
  provider: string;
  lat?: number;
  lon?: number;
  extra?: string;
}): string {
  const latPart =
    params.lat !== undefined ? roundCoord(params.lat, 3).toFixed(3) : "-";
  const lonPart =
    params.lon !== undefined ? roundCoord(params.lon, 3).toFixed(3) : "-";
  return `${params.provider}:${latPart}:${lonPart}:${params.extra ?? ""}`;
}

export async function fetchJsonWithRetry(
  url: string,
  options?: {
    timeoutMs?: number;
    maxRetries?: number;
  }
): Promise<unknown> {
  const timeoutMs = options?.timeoutMs ?? APP_CONFIG.limits.requestTimeoutMs;
  const maxRetries = options?.maxRetries ?? APP_CONFIG.limits.maxRetries;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          "User-Agent": "ATMOS-Platform/1.1",
        },
        cache: "no-store",
      });

      if (!res.ok) {
        const retryable = res.status >= 500 || res.status === 429;
        if (res.status === 429) {
          throw new ServiceError(
            "RATE_LIMITED",
            "Upstream provider rate limit reached",
            429,
            true
          );
        }
        throw new ServiceError(
          "UPSTREAM_ERROR",
          `Upstream responded with status ${res.status}`,
          res.status >= 400 && res.status < 500 ? res.status : 502,
          retryable
        );
      }

      return (await res.json()) as unknown;
    } catch (err) {
      lastError = err;
      if (err instanceof ServiceError && !err.retryable) {
        throw err;
      }
      const isAbort =
        err instanceof Error &&
        (err.name === "AbortError" || err.message.includes("aborted"));
      if (attempt < maxRetries) {
        const base = 250 * 2 ** attempt;
        const jitter = Math.random() * 160;
        await new Promise((r) => setTimeout(r, base + jitter));
        continue;
      }
      if (isAbort) {
        throw new ServiceError(
          "UPSTREAM_TIMEOUT",
          "Upstream weather request timed out",
          504,
          true
        );
      }
    } finally {
      clearTimeout(timer);
    }
  }

  if (lastError instanceof ServiceError) throw lastError;
  throw new ServiceError(
    "UPSTREAM_ERROR",
    lastError instanceof Error ? lastError.message : "Failed to reach upstream",
    502,
    true
  );
}

const ipBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  ipKey: string,
  limit = APP_CONFIG.limits.rateLimitPerMinute,
  windowMs = 60_000
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  if (ipBuckets.size > 1000) {
    for (const [k, v] of ipBuckets) {
      if (now > v.resetAt) ipBuckets.delete(k);
    }
  }
  const bucket = ipBuckets.get(ipKey);
  if (!bucket || now > bucket.resetAt) {
    const resetAt = now + windowMs;
    ipBuckets.set(ipKey, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, resetAt };
  }
  if (bucket.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: bucket.resetAt };
  }
  bucket.count += 1;
  return { allowed: true, remaining: limit - bucket.count, resetAt: bucket.resetAt };
}

export async function cachedFetch<T>(params: {
  key: string;
  ttlMs: number;
  fetcher: () => Promise<T>;
}): Promise<{ data: T; cacheStatus: "live" | "cache" | "stale"; ageSeconds: number; fetchedAt: string }> {
  const now = Date.now();
  const lookup = serverCache.get<T>(params.key, now);
  if (lookup.status === "hit" && lookup.entry) {
    return {
      data: lookup.entry.value,
      cacheStatus: "cache",
      ageSeconds: Math.max(0, Math.round((now - lookup.entry.createdAt) / 1000)),
      fetchedAt: new Date(lookup.entry.createdAt).toISOString(),
    };
  }

  // Promote from shared Upstash Redis when configured
  const remote = await redisGet<T>(params.key);
  if (remote && now < remote.expiresAt) {
    serverCache.set(params.key, remote.value, remote.expiresAt - now);
    return {
      data: remote.value,
      cacheStatus: "cache",
      ageSeconds: Math.max(0, Math.round((now - remote.createdAt) / 1000)),
      fetchedAt: new Date(remote.createdAt).toISOString(),
    };
  }

  try {
    const fresh = await serverCache.dedupe(params.key, params.fetcher);
    const saved = serverCache.set(params.key, fresh, params.ttlMs);
    void redisSet(params.key, saved, (params.ttlMs * 4) / 1000);
    return {
      data: fresh,
      cacheStatus: "live",
      ageSeconds: 0,
      fetchedAt: new Date().toISOString(),
    };
  } catch (err) {
    const fallback = lookup.entry ?? (remote && now < remote.staleUntil ? remote : null);
    if (fallback) {
      return {
        data: fallback.value,
        cacheStatus: "stale",
        ageSeconds: Math.max(0, Math.round((now - fallback.createdAt) / 1000)),
        fetchedAt: new Date(fallback.createdAt).toISOString(),
      };
    }
    throw err;
  }
}
