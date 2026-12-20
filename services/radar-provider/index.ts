import { APP_CONFIG } from "@/config/app";
import { rainViewerSchema } from "@/lib/validation/schemas";
import {
  buildCacheKey,
  cachedFetch,
  fetchJsonWithRetry,
  ServiceError,
} from "@/services/data-cache";
import type { RadarManifest } from "@/types/weather";

/**
 * Fetches observed past precipitation radar frames from RainViewer's public API.
 * Note: Free nowcast and satellite infrared layers were discontinued in the
 * January 2026 RainViewer API transition; ATMOS never fabricates future frames
 * or claims point precipitation detection from raster map tiles alone.
 */
export async function fetchRadarManifest(): Promise<RadarManifest> {
  const key = buildCacheKey({ provider: "rainviewer-maps", extra: "v2-past" });
  const res = await cachedFetch({
    key,
    ttlMs: APP_CONFIG.cacheTtlMs.radar,
    fetcher: () => fetchJsonWithRetry(APP_CONFIG.endpoints.radar),
  });

  const parsed = rainViewerSchema.safeParse(res.data);
  if (!parsed.success) {
    throw new ServiceError(
      "INVALID_RESPONSE",
      "Radar manifest returned unexpected format",
      502,
      false
    );
  }

  return {
    host: parsed.data.host,
    generated: parsed.data.generated,
    past: parsed.data.radar.past,
    source: {
      provider: "rainviewer",
      fetchedAt: res.fetchedAt,
      attribution: "RainViewer",
      usageNotice:
        "Dịch vụ công khai miễn phí RainViewer dành cho nhu cầu cá nhân/giáo dục/cộng đồng nhỏ (không cam kết SLA); độ phủ radar khu vực miền núi phía Bắc phụ thuộc nguồn trạm phản hồi.",
      discontinuedNotice:
        "Nowcast tương lai và vệ tinh hồng ngoại miễn phí đã ngừng hỗ trợ từ bản chuyển đổi API RainViewer tháng 01/2026 — chỉ hiển thị khung radar đã ghi nhận thực tế.",
      pointDetectionSupported: false,
    },
  };
}
