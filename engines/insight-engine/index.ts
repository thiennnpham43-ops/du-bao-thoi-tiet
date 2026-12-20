import { APP_CONFIG } from "@/config/app";
import {
  analyzeDeltas,
  analyzeRainWindows,
  findCurrentHourIndex,
} from "@/engines/forecast-engine";
import { computeSolarContext, getMoonPhaseLabel } from "@/lib/calculations/astronomy";
import { extractClockHHMM } from "@/lib/time/timezone";
import type {
  AirQualityCurrent,
  AlertThresholds,
  InsightSeverity,
  Locale,
  WeatherInsight,
  WeatherSnapshot,
} from "@/types/weather";

const SEVERITY_ORDER: Record<InsightSeverity, number> = {
  warning: 0,
  notice: 1,
  info: 2,
};

/**
 * Deterministic rule-based Insight Engine (ATMOS Intelligence).
 * Every insight exposes its sourceVariables and ruleExplanation so findings are auditable.
 * Validates source & evidence freshness rigorously: stale payloads suppress live operational
 * alerts and emit an explicit stale-data transparency notice instead.
 */
export function generateWeatherInsights(params: {
  weather: WeatherSnapshot;
  airQuality?: AirQualityCurrent | null;
  thresholds: AlertThresholds;
  locale: Locale;
  nowMs?: number;
}): WeatherInsight[] {
  const { weather, airQuality, thresholds, locale } = params;
  const nowMs = params.nowMs ?? Date.now();
  const generatedAt = new Date(nowMs).toISOString();

  const fetchedAtMs = Date.parse(weather.source.fetchedAt);
  const elapsedSinceFetchSec = Number.isFinite(fetchedAtMs)
    ? Math.max(0, Math.round((nowMs - fetchedAtMs) / 1000))
    : weather.source.ageSeconds;
  const effectiveAgeSec = Math.max(weather.source.ageSeconds, elapsedSinceFetchSec);

  const isStaleData =
    weather.source.cacheStatus === "stale" ||
    weather.source.freshness === "stale" ||
    weather.current.precipitationEvidence?.freshness === "stale" ||
    effectiveAgeSec > APP_CONFIG.freshness.insightStaleThresholdSeconds;

  const insights: WeatherInsight[] = [];
  const startIdx = findCurrentHourIndex(weather.hourly, nowMs);

  if (isStaleData) {
    const minsOld = Math.max(1, Math.round(effectiveAgeSec / 60));
    insights.push({
      id: `stale-source-${weather.location.latitude.toFixed(2)}`,
      category: "weather",
      severity: "notice",
      title:
        locale === "vi"
          ? `Dữ liệu thời tiết đã cũ (~${minsOld} phút)`
          : `Weather data is stale (~${minsOld} min old)`,
      description:
        locale === "vi"
          ? "ATMOS tạm ngưng phát cảnh báo mưa, nhiệt độ cao, UV và gió giật cho đến khi tải được bản cập nhật mới từ Open-Meteo."
          : "Live rain, heat, UV, and gust alerts are withheld until fresh upstream data is retrieved from Open-Meteo.",
      affectedPeriod: weather.source.fetchedAt,
      sourceVariables: ["source.fetchedAt", "source.freshness", "source.ageSeconds"],
      generatedAt,
      ruleId: "DATA_FRESHNESS_GUARD",
      ruleExplanation:
        locale === "vi"
          ? `Kích hoạt khi dữ liệu vượt ngưỡng tươi ${Math.round(APP_CONFIG.freshness.insightStaleThresholdSeconds / 60)} phút hoặc được gắn cờ stale.`
          : `Triggered when payload age exceeds ${Math.round(APP_CONFIG.freshness.insightStaleThresholdSeconds / 60)} minutes or is marked stale.`,
    });
  }

  // Operational weather & threshold alerts run ONLY on fresh data
  if (!isStaleData) {
    // 1. Rain risk within next 3 hours / 6 hours
    const rainWindows = analyzeRainWindows(weather.hourly, startIdx);
    const rain3h = rainWindows.find((w) => w.horizonHours === 3);
    const rain6h = rainWindows.find((w) => w.horizonHours === 6);

    if (
      rain3h &&
      rain3h.peakProbability !== null &&
      rain3h.peakProbability >= thresholds.rainProbability
    ) {
      const peakClock = extractClockHHMM(rain3h.peakHourLocal);
      const totalMm = rain3h.totalPrecipitationMm ?? 0;
      insights.push({
        id: `rain-3h-${weather.location.latitude.toFixed(2)}-${rain3h.peakHourLocal ?? "now"}`,
        category: "weather",
        severity: rain3h.peakProbability >= 80 || totalMm >= 5 ? "warning" : "notice",
        title:
          locale === "vi"
            ? `Nguy cơ mưa trong 3 giờ tới (${rain3h.peakProbability}%)`
            : `Rain likely within 3 hours (${rain3h.peakProbability}%)`,
        description:
          locale === "vi"
            ? `Xác suất mưa đạt đỉnh ${rain3h.peakProbability}% khoảng ${peakClock}, trung bình cửa sổ 3 giờ là ${rain3h.averageProbability ?? "—"}%, tổng lượng ước tính ${totalMm.toFixed(1)} mm.`
            : `Precipitation probability peaks at ${rain3h.peakProbability}% around ${peakClock} (3h average ${rain3h.averageProbability ?? "—"}%), totaling ~${totalMm.toFixed(1)} mm.`,
        affectedPeriod: locale === "vi" ? "3 giờ tới" : "Next 3 hours",
        sourceVariables: ["precipitation_probability", "precipitation", "weather_code"],
        generatedAt,
        ruleId: "RAIN_PROB_3H",
        ruleExplanation:
          locale === "vi"
            ? `Kích hoạt khi xác suất đỉnh 3 giờ ≥ ngưỡng ${thresholds.rainProbability}%.`
            : `Triggered when 3-hour peak probability ≥ ${thresholds.rainProbability}%.`,
      });
    } else if (
      rain6h &&
      rain6h.averageProbability !== null &&
      rain6h.averageProbability >= Math.max(40, thresholds.rainProbability - 15)
    ) {
      insights.push({
        id: `rain-6h-${weather.location.latitude.toFixed(2)}`,
        category: "weather",
        severity: "info",
        title:
          locale === "vi"
            ? `Có khả năng mưa rải rác trong 6 giờ tới`
            : `Scattered rain possible over next 6 hours`,
        description:
          locale === "vi"
            ? `Xác suất trung bình 6 giờ ở mức ${rain6h.averageProbability}% (lượng mưa dự kiến ${(rain6h.totalPrecipitationMm ?? 0).toFixed(1)} mm).`
            : `Mean 6-hour rain probability is ${rain6h.averageProbability}% (~${(rain6h.totalPrecipitationMm ?? 0).toFixed(1)} mm expected).`,
        affectedPeriod: locale === "vi" ? "6 giờ tới" : "Next 6 hours",
        sourceVariables: ["precipitation_probability", "precipitation"],
        generatedAt,
        ruleId: "RAIN_AVG_6H",
        ruleExplanation:
          locale === "vi"
            ? "Tổng hợp xác suất trung bình cửa sổ 6 giờ và tổng lượng mưa."
            : "Combines 6-hour mean probability and accumulated rainfall.",
      });
    }

    // 2. Temperature trend (6h delta)
    const tempDeltas = analyzeDeltas({
      hourly: weather.hourly,
      startIdx,
      selector: (h) => h.temperature,
      steadyThreshold: 1.0,
    });
    const t6 = tempDeltas.find((d) => d.hoursAhead === 6);
    if (t6 && t6.delta !== null && Math.abs(t6.delta) >= 3) {
      const rising = t6.delta > 0;
      insights.push({
        id: `temp-6h-${rising ? "up" : "down"}`,
        category: "weather",
        severity: Math.abs(t6.delta) >= 6 ? "notice" : "info",
        title:
          locale === "vi"
            ? rising
              ? `Nhiệt độ tăng ${t6.delta.toFixed(1)}°C trong 6 giờ tới`
              : `Nhiệt độ giảm ${Math.abs(t6.delta).toFixed(1)}°C trong 6 giờ tới`
            : rising
            ? `Temperature rises ${t6.delta.toFixed(1)}°C over 6 hours`
            : `Temperature drops ${Math.abs(t6.delta).toFixed(1)}°C over 6 hours`,
        description:
          locale === "vi"
            ? `Từ ${t6.startValue?.toFixed(1)}°C dự kiến chuyển sang ${t6.endValue?.toFixed(1)}°C sau 6 giờ.`
            : `Forecast moves from ${t6.startValue?.toFixed(1)}°C to ${t6.endValue?.toFixed(1)}°C in 6 hours.`,
        affectedPeriod: locale === "vi" ? "6 giờ tới" : "Next 6 hours",
        sourceVariables: ["temperature_2m"],
        generatedAt,
        ruleId: "TEMP_DELTA_6H",
        ruleExplanation:
          locale === "vi"
            ? "Kích hoạt khi chênh lệch nhiệt độ 6 giờ ≥ 3.0°C."
            : "Triggered when 6-hour temperature change reaches ≥ 3.0°C.",
      });
    }

    // 3. High heat threshold
    const curTemp = weather.current.temperature;
    if (curTemp !== null && curTemp >= thresholds.highTemperatureC) {
      insights.push({
        id: `heat-now-${Math.round(curTemp)}`,
        category: "outdoor",
        severity: "warning",
        title:
          locale === "vi"
            ? `Nhiệt độ cao: ${curTemp.toFixed(1)}°C`
            : `High temperature: ${curTemp.toFixed(1)}°C`,
        description:
          locale === "vi"
            ? `Cao hơn ngưỡng bạn đặt (${thresholds.highTemperatureC}°C). Nhiệt độ cảm nhận hiện tại ${weather.current.feelsLike?.toFixed(1) ?? "—"}°C.`
            : `Above your ${thresholds.highTemperatureC}°C threshold. Current apparent temperature is ${weather.current.feelsLike?.toFixed(1) ?? "—"}°C.`,
        affectedPeriod: locale === "vi" ? "Hiện tại" : "Now",
        sourceVariables: ["temperature_2m", "apparent_temperature"],
        generatedAt,
        ruleId: "HEAT_THRESHOLD",
        ruleExplanation:
          locale === "vi"
            ? `Kích hoạt khi nhiệt độ ≥ ${thresholds.highTemperatureC}°C.`
            : `Triggered when air temperature ≥ ${thresholds.highTemperatureC}°C.`,
      });
    }

    // 4. UV Index threshold
    const uv = weather.current.uvIndex ?? weather.hourly[startIdx]?.uvIndex ?? null;
    if (uv !== null && uv >= thresholds.uvIndex) {
      insights.push({
        id: `uv-${Math.round(uv)}`,
        category: "environment",
        severity: uv >= 8 ? "warning" : "notice",
        title:
          locale === "vi"
            ? `Chỉ số UV cao (${uv.toFixed(1)})`
            : `Elevated UV index (${uv.toFixed(1)})`,
        description:
          locale === "vi"
            ? "Bức xạ cực tím vượt ngưỡng thiết lập. Nên hạn chế phơi nắng trực tiếp lâu ngoài trời."
            : "UV index exceeds your configured threshold. Limit prolonged direct sun exposure.",
        affectedPeriod: locale === "vi" ? "Giờ hiện tại" : "Current hour",
        sourceVariables: ["uv_index"],
        generatedAt,
        ruleId: "UV_THRESHOLD",
        ruleExplanation:
          locale === "vi"
            ? `Kích hoạt khi chỉ số UV ≥ ${thresholds.uvIndex}.`
            : `Triggered when UV index ≥ ${thresholds.uvIndex}.`,
      });
    }

    // 5. Wind gusts
    const gust = weather.current.windGusts ?? weather.hourly[startIdx]?.windGusts ?? null;
    if (gust !== null && gust >= thresholds.windGustKmh) {
      insights.push({
        id: `wind-gust-${Math.round(gust)}`,
        category: "weather",
        severity: gust >= 65 ? "warning" : "notice",
        title:
          locale === "vi"
            ? `Gió giật mạnh: ${gust.toFixed(0)} km/h`
            : `Strong wind gusts: ${gust.toFixed(0)} km/h`,
        description:
          locale === "vi"
            ? `Gió trung bình ${weather.current.windSpeed?.toFixed(1) ?? "—"} km/h, giật cực đại đạt ${gust.toFixed(1)} km/h.`
            : `Sustained wind is ${weather.current.windSpeed?.toFixed(1) ?? "—"} km/h with gusts up to ${gust.toFixed(1)} km/h.`,
        affectedPeriod: locale === "vi" ? "Hiện tại" : "Now",
        sourceVariables: ["wind_speed_10m", "wind_gusts_10m"],
        generatedAt,
        ruleId: "WIND_GUST_THRESHOLD",
        ruleExplanation:
          locale === "vi"
            ? `Kích hoạt khi gió giật ≥ ${thresholds.windGustKmh} km/h.`
            : `Triggered when wind gust ≥ ${thresholds.windGustKmh} km/h.`,
      });
    }

    // 6. Air Quality (US AQI scale)
    if (airQuality && airQuality.usAqi !== null && airQuality.usAqi >= thresholds.usAqi) {
      insights.push({
        id: `aqi-us-${Math.round(airQuality.usAqi)}`,
        category: "environment",
        severity: airQuality.usAqi >= 151 ? "warning" : "notice",
        title:
          locale === "vi"
            ? `US AQI đạt ${Math.round(airQuality.usAqi)} (vượt ngưỡng)`
            : `US AQI at ${Math.round(airQuality.usAqi)} (above threshold)`,
        description:
          locale === "vi"
            ? `Nồng độ PM2.5 hiện tại ${airQuality.pm2_5?.toFixed(1) ?? "—"} µg/m³, PM10 ${airQuality.pm10?.toFixed(1) ?? "—"} µg/m³. Nguồn: Open-Meteo Air Quality.`
            : `Current PM2.5 is ${airQuality.pm2_5?.toFixed(1) ?? "—"} µg/m³, PM10 is ${airQuality.pm10?.toFixed(1) ?? "—"} µg/m³. Source: Open-Meteo Air Quality.`,
        affectedPeriod: airQuality.time,
        sourceVariables: ["us_aqi", "pm2_5", "pm10"],
        generatedAt,
        ruleId: "US_AQI_THRESHOLD",
        ruleExplanation:
          locale === "vi"
            ? `Kích hoạt khi US AQI ≥ ngưỡng ${thresholds.usAqi}. Không nhầm lẫn với thang EAQI.`
            : `Triggered when US AQI ≥ ${thresholds.usAqi}. Distinct from European AQI scale.`,
      });
    }

    // 7. Pressure trend (6h) — never claims a storm from a single reading
    const pressureDeltas = analyzeDeltas({
      hourly: weather.hourly,
      startIdx,
      selector: (h) => h.pressureMsl,
      steadyThreshold: 1.5,
    });
    const p6 = pressureDeltas.find((d) => d.hoursAhead === 6);
    if (p6 && p6.delta !== null && Math.abs(p6.delta) >= 3) {
      const falling = p6.delta < 0;
      insights.push({
        id: `pressure-6h-${falling ? "drop" : "rise"}`,
        category: "weather",
        severity: "info",
        title:
          locale === "vi"
            ? falling
              ? `Áp suất giảm ${Math.abs(p6.delta).toFixed(1)} hPa trong 6 giờ`
              : `Áp suất tăng ${p6.delta.toFixed(1)} hPa trong 6 giờ`
            : falling
            ? `Pressure falling ${Math.abs(p6.delta).toFixed(1)} hPa over 6h`
            : `Pressure rising ${p6.delta.toFixed(1)} hPa over 6h`,
        description:
          locale === "vi"
            ? falling
              ? "Áp suất giảm nhanh có thể đi kèm thay đổi thời tiết; theo dõi cùng xác suất mưa và radar."
              : "Áp suất tăng thường gắn với khối khí ổn định hơn."
            : falling
            ? "A steady pressure drop can precede changing weather; pair with rain probability and radar."
            : "Rising pressure typically accompanies more settled air.",
        affectedPeriod: locale === "vi" ? "6 giờ tới" : "Next 6 hours",
        sourceVariables: ["pressure_msl"],
        generatedAt,
        ruleId: "PRESSURE_TREND_6H",
        ruleExplanation:
          locale === "vi"
            ? "Dựa trên độ dốc áp suất 6 giờ (không kết luận bão từ một giá trị đơn)."
            : "Based on 6-hour pressure gradient (never infers a storm from one reading).",
      });
    }
  }

  // 8. Astronomical Moon & Sky info (ephemeris-derived, always valid)
  const solar = computeSolarContext(
    new Date(nowMs),
    weather.location.latitude,
    weather.location.longitude
  );
  const cloud = !isStaleData ? weather.current.cloudCover : null;
  insights.push({
    id: `sky-moon-${weather.location.latitude.toFixed(1)}`,
    category: "sky",
    severity: "info",
    title:
      locale === "vi"
        ? `${getMoonPhaseLabel(solar.moonPhase, "vi")} (${Math.round(solar.moonFraction * 100)}% sáng)`
        : `${getMoonPhaseLabel(solar.moonPhase, "en")} (${Math.round(solar.moonFraction * 100)}% lit)`,
    description:
      locale === "vi"
        ? cloud !== null
          ? `Độ phủ mây hiện tại ${Math.round(cloud)}%. ${
              cloud < 30
                ? "Bầu trời khá quang, thuận lợi hơn để quan sát."
                : "Mây có thể che khuất tầm nhìn thiên văn."
            }`
          : "Dữ liệu mây tươi hiện chưa có để ước tính tầm nhìn bầu trời."
        : cloud !== null
        ? `Current cloud cover is ${Math.round(cloud)}%. ${
            cloud < 30
              ? "Relatively clear skies favor viewing estimates."
              : "Clouds may obstruct viewing conditions."
          }`
        : "Fresh cloud cover is unavailable to estimate sky viewing.",
    affectedPeriod: locale === "vi" ? "Đêm nay" : "Tonight",
    sourceVariables: ["cloud_cover", "suncalc_moon_phase"],
    generatedAt,
    ruleId: "SKY_MOON_ESTIMATE",
    ruleExplanation:
      locale === "vi"
        ? "Tính pha trăng bằng SunCalc kết hợp độ phủ mây mô hình."
        : "Combines SunCalc lunar geometry with modeled cloud cover.",
  });

  // Sort by severity and deduplicate IDs
  const seen = new Set<string>();
  return insights
    .filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    })
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
}
