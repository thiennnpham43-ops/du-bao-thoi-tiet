import { APP_CONFIG } from "@/config/app";
import {
  analyzeRainWindows,
  findCurrentHourIndex,
} from "@/engines/forecast-engine";
import type {
  AirQualityCurrent,
  Locale,
  OutdoorScoreBreakdown,
  WeatherSnapshot,
} from "@/types/weather";
import { clamp } from "@/lib/calculations/units";

export type OutdoorScoreInputs = {
  rainRisk: number | null; // 0..100 penalty
  thermalPenalty: number | null; // 0..100 penalty
  windPenalty: number | null; // 0..100 penalty
  uvPenalty: number | null; // 0..100 penalty
  airQualityPenalty: number | null; // 0..100 penalty
};

export function computeRainRiskPenalty(params: {
  precipProbPct: number | null;
  precipMm: number | null;
}): number | null {
  const { precipProbPct, precipMm } = params;
  if (precipProbPct === null && precipMm === null) return null;
  const probPart = precipProbPct !== null ? clamp(precipProbPct, 0, 100) * 0.72 : 0;
  const amountPart = precipMm !== null ? clamp(precipMm / 6, 0, 1) * 100 * 0.45 : 0;
  if (precipProbPct === null) return clamp((precipMm ?? 0) * 18, 0, 100);
  if (precipMm === null) return clamp(precipProbPct, 0, 100);
  return clamp(probPart + amountPart, 0, 100);
}

export function computeThermalPenalty(apparentTempC: number | null): number | null {
  if (apparentTempC === null || !Number.isFinite(apparentTempC)) return null;
  // Comfort window: 18°C to 26°C yields 0 penalty
  if (apparentTempC >= 18 && apparentTempC <= 26) return 0;
  if (apparentTempC < 18) {
    return clamp(((18 - apparentTempC) / 18) * 100, 0, 100);
  }
  return clamp(((apparentTempC - 26) / 16) * 100, 0, 100);
}

export function computeWindPenalty(
  windSpeedKmh: number | null,
  windGustKmh: number | null
): number | null {
  if (windSpeedKmh === null && windGustKmh === null) return null;
  const effective = Math.max(
    windSpeedKmh ?? 0,
    windGustKmh !== null ? windGustKmh * 0.75 : 0
  );
  if (effective <= 15) return 0;
  return clamp(((effective - 15) / 45) * 100, 0, 100);
}

export function computeUvPenalty(uvIndex: number | null): number | null {
  if (uvIndex === null || !Number.isFinite(uvIndex)) return null;
  if (uvIndex <= 2) return 0;
  return clamp(((uvIndex - 2) / 9) * 100, 0, 100);
}

export function computeAirQualityPenalty(
  usAqi: number | null,
  europeanAqi: number | null
): number | null {
  if (usAqi !== null && Number.isFinite(usAqi)) {
    if (usAqi <= 50) return clamp((usAqi / 50) * 12, 0, 12);
    return clamp(12 + ((usAqi - 50) / 150) * 88, 0, 100);
  }
  if (europeanAqi !== null && Number.isFinite(europeanAqi)) {
    if (europeanAqi <= 20) return 5;
    return clamp(((europeanAqi - 20) / 80) * 95, 0, 100);
  }
  return null;
}

/**
 * Re-weights available inputs proportionally when some upstream variables are null.
 * Uses current-hour alignment (`findCurrentHourIndex`) and a 3-hour precipitation window
 * rather than assuming `hourly[0]` (midnight) is the current hour.
 * Returns null score when data completeness drops below 50%.
 */
export function calculateOutdoorScore(params: {
  weather: WeatherSnapshot;
  airQuality?: AirQualityCurrent | null;
  locale: Locale;
  nowMs?: number;
}): OutdoorScoreBreakdown {
  const { weather, airQuality, locale, nowMs } = params;
  const current = weather.current;

  const currentIdx = findCurrentHourIndex(weather.hourly, nowMs);
  const currentHour = weather.hourly[currentIdx] ?? null;
  const rainWindows = analyzeRainWindows(weather.hourly, currentIdx);
  const rain3h = rainWindows.find((w) => w.horizonHours === 3) ?? null;

  // Combine 3-hour near-term window probability and current-interval / 3h accumulation
  const rainProb =
    rain3h?.peakProbability ?? currentHour?.precipitationProbability ?? null;
  const currentPrecip = current.precipitation;
  const near3hPrecip = rain3h?.totalPrecipitationMm ?? currentHour?.precipitation ?? null;
  const rainMm =
    currentPrecip !== null && near3hPrecip !== null
      ? Math.max(currentPrecip, near3hPrecip)
      : currentPrecip ?? near3hPrecip;

  const feelsLike = current.feelsLike ?? current.temperature;
  const wind = current.windSpeed;
  const gust = current.windGusts;
  const uv = current.uvIndex ?? currentHour?.uvIndex ?? null;
  const usAqi = airQuality?.usAqi ?? null;
  const euAqi = airQuality?.europeanAqi ?? null;

  const rawEntries: Array<{
    key: "rain" | "thermal" | "wind" | "uv" | "air";
    weight: number;
    penalty: number | null;
    rawValue: string | null;
    reason: string;
  }> = [
    {
      key: "rain",
      weight: APP_CONFIG.outdoorWeights.rain,
      penalty: computeRainRiskPenalty({ precipProbPct: rainProb, precipMm: rainMm }),
      rawValue:
        rainProb !== null || rainMm !== null
          ? `${rainProb ?? "—"}% (3h) · ${rainMm !== null ? rainMm.toFixed(1) : "—"} mm`
          : null,
      reason:
        locale === "vi"
          ? "Tính từ cửa sổ mưa 3 giờ tới (theo giờ hiện tại) kết hợp lượng mưa hiện tại."
          : "Based on the upcoming 3-hour precipitation window aligned to current hour plus live accumulation.",
    },
    {
      key: "thermal",
      weight: APP_CONFIG.outdoorWeights.thermal,
      penalty: computeThermalPenalty(feelsLike),
      rawValue: feelsLike !== null ? `${feelsLike.toFixed(1)}°C` : null,
      reason:
        locale === "vi"
          ? "Vùng thoải mái tham chiếu 18–26°C theo nhiệt độ cảm nhận."
          : "Reference comfort band is 18–26°C apparent temperature.",
    },
    {
      key: "wind",
      weight: APP_CONFIG.outdoorWeights.wind,
      penalty: computeWindPenalty(wind, gust),
      rawValue:
        wind !== null
          ? `${wind.toFixed(1)} km/h${gust !== null ? ` (giật ${gust.toFixed(0)})` : ""}`
          : null,
      reason:
        locale === "vi"
          ? "Gió dưới 15 km/h không bị trừ điểm."
          : "Wind up to 15 km/h applies no penalty.",
    },
    {
      key: "uv",
      weight: APP_CONFIG.outdoorWeights.uv,
      penalty: computeUvPenalty(uv),
      rawValue: uv !== null ? `UV ${uv.toFixed(1)}` : null,
      reason:
        locale === "vi"
          ? "Chỉ số UV theo giờ hiện tại; trên 2 bắt đầu cộng điểm bất lợi."
          : "Current-hour UV index; values above 2 add progressive penalty.",
    },
    {
      key: "air",
      weight: APP_CONFIG.outdoorWeights.air,
      penalty: computeAirQualityPenalty(usAqi, euAqi),
      rawValue:
        usAqi !== null
          ? `US AQI ${Math.round(usAqi)}`
          : euAqi !== null
          ? `EAQI ${Math.round(euAqi)}`
          : null,
      reason:
        locale === "vi"
          ? "Ưu tiên thang US AQI; dự phòng EAQI nếu thiếu."
          : "Uses US AQI when present, falling back to EAQI.",
    },
  ];

  const availableWeight = rawEntries.reduce(
    (sum, item) => (item.penalty !== null ? sum + item.weight : sum),
    0
  );
  const dataCompleteness = Math.round(availableWeight * 100);

  const disclaimer =
    locale === "vi"
      ? "Chỉ số tiện ích thử nghiệm, không phải chỉ số sức khỏe được chứng nhận hay khuyến nghị y tế."
      : "Experimental convenience index, not a certified health metric or medical advice.";

  if (availableWeight < 0.5) {
    return {
      score: null,
      dataCompleteness,
      status: "insufficient",
      components: rawEntries.map((item) => ({
        ...item,
        adjustedWeight: null,
      })),
      disclaimer,
    };
  }

  let totalPenalty = 0;
  const components = rawEntries.map((item) => {
    if (item.penalty === null) {
      return { ...item, adjustedWeight: null };
    }
    const adjustedWeight = item.weight / availableWeight;
    totalPenalty += item.penalty * adjustedWeight;
    return { ...item, adjustedWeight };
  });

  const score = Math.round(clamp(100 - totalPenalty, 0, 100));
  const status: OutdoorScoreBreakdown["status"] =
    score >= 78 ? "good" : score >= 58 ? "fair" : score >= 38 ? "caution" : "poor";

  return {
    score,
    dataCompleteness,
    status,
    components,
    disclaimer,
  };
}
