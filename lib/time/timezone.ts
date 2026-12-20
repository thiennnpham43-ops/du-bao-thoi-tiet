import type { Locale } from "@/types/weather";

/**
 * Parses an Open-Meteo local timestamp string ("YYYY-MM-DDTHH:mm") paired with
 * a known `utcOffsetSeconds` into a true UTC epoch timestamp (ms).
 * Never mutates via host browser timezone.
 */
export function parseProviderLocalTimeToUtcMs(
  localIso: string,
  utcOffsetSeconds: number
): number {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(
      localIso.trim()
    );
  if (!match) {
    const fallback = Date.parse(localIso);
    return Number.isNaN(fallback) ? 0 : fallback;
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hour = Number(match[4] ?? "0");
  const minute = Number(match[5] ?? "0");
  const second = Number(match[6] ?? "0");

  const asUtc = Date.UTC(year, month, day, hour, minute, second);
  return asUtc - utcOffsetSeconds * 1000;
}

export function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function formatTimeInTimezone(
  date: Date | number,
  timezone: string,
  locale: Locale = "vi",
  options?: Intl.DateTimeFormatOptions
): string {
  const safeTz = isValidTimezone(timezone) ? timezone : "UTC";
  const d = typeof date === "number" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: safeTz,
    ...options,
  }).format(d);
}

export function formatLocalDateShort(
  dateStr: string,
  locale: Locale = "vi"
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const d = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0)
  );
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "UTC",
  }).format(d);
}

export function formatWeekdayShort(
  dateStr: string,
  locale: Locale = "vi",
  isFirstToday = false
): string {
  if (isFirstToday) return locale === "vi" ? "Hôm nay" : "Today";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const d = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0)
  );
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    weekday: "short",
    timeZone: "UTC",
  }).format(d);
}

/**
 * Extract clock label "HH:mm" directly from a provider local timestamp string
 * so DST transitions and location timezones stay exact.
 */
export function extractClockHHMM(localIso: string | null): string {
  if (!localIso) return "—";
  const match = /T(\d{2}:\d{2})/.exec(localIso);
  return match?.[1] ?? "—";
}

export function formatAgeLabel(ageSeconds: number, locale: Locale): string {
  if (ageSeconds < 60) {
    return locale === "vi" ? "vừa xong" : "just now";
  }
  const mins = Math.round(ageSeconds / 60);
  if (mins < 60) {
    return locale === "vi" ? `${mins} phút trước` : `${mins}m ago`;
  }
  const hrs = Math.round(mins / 60);
  return locale === "vi" ? `${hrs} giờ trước` : `${hrs}h ago`;
}

export function formatCoordinates(lat: number, lon: number): string {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(3)}°${ns}, ${Math.abs(lon).toFixed(3)}°${ew}`;
}
