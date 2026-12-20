import { isPrecipitationCode } from "@/config/wmo";
import { extractClockHHMM } from "@/lib/time/timezone";
import type {
  AirQualityCurrent,
  HourlyForecast,
  Locale,
  WeatherSnapshot,
} from "@/types/weather";

export type LivingAdviceItem = {
  id: "laundry" | "commute" | "clothing" | "garden";
  title: string;
  verdict: string;
  status: "good" | "caution" | "avoid";
  detail: string;
  metricsUsed: string;
};

function hourOf(iso: string): number {
  const m = /T(\d{2}):/.exec(iso);
  return m ? Number(m[1]) : 0;
}

function avg(arr: Array<number | null>): number | null {
  const v = arr.filter((x): x is number => x !== null && Number.isFinite(x));
  return v.length > 0 ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

function max(arr: Array<number | null>): number | null {
  const v = arr.filter((x): x is number => x !== null && Number.isFinite(x));
  return v.length > 0 ? Math.max(...v) : null;
}

function min(arr: Array<number | null>): number | null {
  const v = arr.filter((x): x is number => x !== null && Number.isFinite(x));
  return v.length > 0 ? Math.min(...v) : null;
}

/**
 * Generates grounded, actionable daily living tips strictly derived from
 * real hourly weather and air-quality variables for the selected location.
 * Never fabricates advice or medical claims.
 */
export function buildDailyLivingAdvice(params: {
  weather: WeatherSnapshot;
  airQuality?: AirQualityCurrent | null;
  locale: Locale;
}): LivingAdviceItem[] {
  const { weather, airQuality, locale } = params;
  const vi = locale === "vi";
  const todayDate = weather.daily[0]?.date ?? weather.current.time.slice(0, 10);
  const todayHours = weather.hourly.filter((h) => h.time.startsWith(todayDate));
  const next24 = todayHours.length >= 6 ? todayHours : weather.hourly.slice(0, 24);
  const daytime = next24.filter((h) => {
    const hr = hourOf(h.time);
    return hr >= 7 && hr <= 17;
  });
  const pool = daytime.length > 0 ? daytime : next24;

  // 1. Laundry / Drying clothes
  const dayRainProb = max(pool.map((h) => h.precipitationProbability)) ?? 0;
  const dayRainMm = pool.reduce((s, h) => s + (h.precipitation ?? 0), 0);
  const dayRh = avg(pool.map((h) => h.humidity));
  const dayWind = avg(pool.map((h) => h.windSpeed));
  const dayCloud = avg(pool.map((h) => h.cloudCover));

  let laundryStatus: LivingAdviceItem["status"] = "good";
  let laundryVerdict = vi ? "Phơi được" : "Good to dry";
  let laundryDetail = "";

  if (dayRainProb >= 55 || dayRainMm >= 1.5) {
    laundryStatus = "avoid";
    laundryVerdict = vi ? "Nên phơi trong nhà" : "Dry indoors";
    laundryDetail = vi
      ? `Ban ngày có nguy cơ mưa tới ${dayRainProb}% (~${dayRainMm.toFixed(1)} mm).`
      : `Daytime rain chance reaches ${dayRainProb}% (~${dayRainMm.toFixed(1)} mm).`;
  } else if (dayRainProb >= 30 || (dayRh !== null && dayRh >= 82)) {
    laundryStatus = "caution";
    laundryVerdict = vi ? "Khô chậm / lưu ý mưa" : "Slow drying";
    laundryDetail = vi
      ? `Ẩm ban ngày TB ${dayRh !== null ? Math.round(dayRh) : "—"}%, mây ${dayCloud !== null ? Math.round(dayCloud) : "—"}%, xác suất mưa đỉnh ${dayRainProb}%.`
      : `Daytime RH averages ${dayRh !== null ? Math.round(dayRh) : "—"}%, peak rain ${dayRainProb}%.`;
  } else {
    laundryStatus = "good";
    laundryVerdict = vi ? "Khô ráo, thuận lợi" : "Dry and favorable";
    laundryDetail = vi
      ? `Không mưa (${dayRainProb}%, ${dayRainMm.toFixed(1)} mm), ẩm TB ${dayRh !== null ? Math.round(dayRh) : "—"}%, gió ${dayWind !== null ? dayWind.toFixed(1) : "—"} km/h.`
      : `Dry (${dayRainProb}%, ${dayRainMm.toFixed(1)} mm), RH ${dayRh !== null ? Math.round(dayRh) : "—"}%, wind ${dayWind !== null ? dayWind.toFixed(1) : "—"} km/h.`;
  }

  // 2. Commute / Raincoat / Fog
  const commuteHours = next24.filter((h) => {
    const hr = hourOf(h.time);
    return (hr >= 6 && hr <= 9) || (hr >= 16 && hr <= 19);
  });
  const cPool = commuteHours.length > 0 ? commuteHours : next24;
  const cRainProb = max(cPool.map((h) => h.precipitationProbability)) ?? 0;
  const cRainMm = cPool.reduce((s, h) => s + (h.precipitation ?? 0), 0);
  const cVisMin = min(cPool.map((h) => h.visibility));
  const cFog = cPool.some(
    (h) =>
      h.weatherCode === 45 ||
      h.weatherCode === 48 ||
      (h.temperature !== null &&
        h.dewPoint !== null &&
        h.humidity !== null &&
        h.temperature - h.dewPoint <= 2.2 &&
        h.humidity >= 86)
  );
  const cWetHour: HourlyForecast | undefined = cPool.find(
    (h) =>
      (h.precipitationProbability ?? 0) >= 35 ||
      (h.precipitation ?? 0) >= 0.2 ||
      isPrecipitationCode(h.weatherCode)
  );

  let commuteStatus: LivingAdviceItem["status"] = "good";
  let commuteVerdict = vi ? "Đường khô, tầm nhìn tốt" : "Dry commute";
  let commuteDetail = vi
    ? "Khung giờ đi làm/về (06–09h, 16–19h) chưa có tín hiệu mưa đáng kể."
    : "No significant rain expected during peak commute hours.";

  if (cRainProb >= 55 || cRainMm >= 1.2) {
    commuteStatus = "avoid";
    commuteVerdict = vi ? "Nên mang áo mưa" : "Bring rain gear";
    commuteDetail = vi
      ? `Giờ cao điểm có mưa (${cRainProb}%, ~${cRainMm.toFixed(1)} mm${cWetHour ? `, từ khoảng ${extractClockHHMM(cWetHour.time)}` : ""}).`
      : `Rain risk during commute (${cRainProb}%, ~${cRainMm.toFixed(1)} mm).`;
  } else if (cFog || (cVisMin !== null && cVisMin < 4000) || cRainProb >= 30) {
    commuteStatus = "caution";
    commuteVerdict = cFog
      ? vi
        ? "Lưu ý sương mù sáng/chiều"
        : "Watch for fog"
      : vi
      ? "Lưu ý mưa nhẹ rải rác"
      : "Light rain possible";
    commuteDetail = vi
      ? `Tầm nhìn thấp nhất ${cVisMin !== null ? `${(cVisMin / 1000).toFixed(1)} km` : "—"}, xác suất mưa ${cRainProb}%.`
      : `Lowest visibility ${cVisMin !== null ? `${(cVisMin / 1000).toFixed(1)} km` : "—"}, rain chance ${cRainProb}%.`;
  }

  // 3. Clothing & Thermal comfort
  const tMin = weather.daily[0]?.tempMin ?? min(next24.map((h) => h.temperature));
  const tMax = weather.daily[0]?.tempMax ?? max(next24.map((h) => h.temperature));
  const fMin = weather.daily[0]?.feelsLikeMin ?? min(next24.map((h) => h.feelsLike));
  const swing = tMin !== null && tMax !== null ? tMax - tMin : null;

  let clothStatus: LivingAdviceItem["status"] = "good";
  let clothVerdict = vi ? "Thoải mái" : "Comfortable";
  let clothDetail = "";

  if ((fMin ?? tMin ?? 20) <= 12) {
    clothStatus = "caution";
    clothVerdict = vi ? "Mặc ấm, nhiều lớp" : "Dress warmly";
    clothDetail = vi
      ? `Sáng sớm/đêm lạnh xuống ${tMin !== null ? Math.round(tMin) : "—"}°C (cảm nhận ${fMin !== null ? Math.round(fMin) : "—"}°C); ban ngày lên ${tMax !== null ? Math.round(tMax) : "—"}°C.`
      : `Drops to ${tMin !== null ? Math.round(tMin) : "—"}°C overnight (feels ${fMin !== null ? Math.round(fMin) : "—"}°C); daytime high ${tMax !== null ? Math.round(tMax) : "—"}°C.`;
  } else if (tMax !== null && tMax >= 33) {
    clothStatus = "avoid";
    clothVerdict = vi ? "Gọn nhẹ, chống nắng" : "Light & sun-safe";
    clothDetail = vi
      ? `Ban ngày nắng nóng tới ${Math.round(tMax)}°C; nên mặc thoáng mát và bổ sung nước.`
      : `Daytime peak ${Math.round(tMax)}°C; wear breathable clothes and hydrate.`;
  } else if (swing !== null && swing >= 7) {
    clothStatus = "caution";
    clothVerdict = vi ? "Mặc lớp dễ cởi" : "Layer clothes";
    clothDetail = vi
      ? `Chênh lệch ngày–đêm ${swing.toFixed(1)}°C (${tMin?.toFixed(0) ?? "—"}–${tMax?.toFixed(0) ?? "—"}°C).`
      : `Day–night swing is ${swing.toFixed(1)}°C (${tMin?.toFixed(0) ?? "—"}–${tMax?.toFixed(0) ?? "—"}°C).`;
  } else {
    clothVerdict = vi ? "Trang phục nhẹ, dễ chịu" : "Light casual";
    clothDetail = vi
      ? `Nhiệt độ trong ngày ổn định quanh ${tMin?.toFixed(0) ?? "—"}–${tMax?.toFixed(0) ?? "—"}°C.`
      : `Steady daytime band around ${tMin?.toFixed(0) ?? "—"}–${tMax?.toFixed(0) ?? "—"}°C.`;
  }

  // 4. Outdoor / Garden watering
  const next2DaysMm =
    (weather.daily[0]?.precipitationSum ?? 0) +
    (weather.daily[1]?.precipitationSum ?? 0);
  const maxGust = max(next24.map((h) => h.windGusts));
  const usAqi = airQuality?.usAqi ?? null;

  let gardenStatus: LivingAdviceItem["status"] = "good";
  let gardenVerdict = vi ? "Phù hợp ngoài trời" : "Good outdoors";
  let gardenDetail = "";

  if (usAqi !== null && usAqi >= 150) {
    gardenStatus = "avoid";
    gardenVerdict = vi ? "Hạn chế vận động nặng" : "Limit heavy outdoors";
    gardenDetail = vi
      ? `US AQI hiện ở mức ${Math.round(usAqi)} (kém).`
      : `US AQI is elevated at ${Math.round(usAqi)}.`;
  } else if (next2DaysMm >= 3.0) {
    gardenStatus = "caution";
    gardenVerdict = vi ? "Chờ mưa tự nhiên" : "Rain coming";
    gardenDetail = vi
      ? `Dự báo 48 giờ tới có khoảng ${next2DaysMm.toFixed(1)} mm mưa — có thể giảm tưới cây.`
      : `~${next2DaysMm.toFixed(1)} mm projected over 48h — hold off watering.`;
  } else if (maxGust !== null && maxGust >= 40) {
    gardenStatus = "caution";
    gardenVerdict = vi ? "Lưu ý gió giật mạnh" : "Watch wind gusts";
    gardenDetail = vi
      ? `Gió giật có thể đạt ${Math.round(maxGust)} km/h.`
      : `Wind gusts may hit ${Math.round(maxGust)} km/h.`;
  } else {
    gardenStatus = "good";
    gardenVerdict = vi ? "Thuận lợi ngoài trời" : "Favorable outdoors";
    gardenDetail = vi
      ? `48h tới ít mưa (${next2DaysMm.toFixed(1)} mm)${usAqi !== null ? `, US AQI ${Math.round(usAqi)}` : ""}.`
      : `Low 48h rain (${next2DaysMm.toFixed(1)} mm)${usAqi !== null ? `, US AQI ${Math.round(usAqi)}` : ""}.`;
  }

  return [
    {
      id: "laundry",
      title: vi ? "Phơi đồ" : "Laundry",
      verdict: laundryVerdict,
      status: laundryStatus,
      detail: laundryDetail,
      metricsUsed: "precipitation_probability, humidity, wind",
    },
    {
      id: "commute",
      title: vi ? "Di chuyển" : "Commute",
      verdict: commuteVerdict,
      status: commuteStatus,
      detail: commuteDetail,
      metricsUsed: "precipitation, visibility, dew_point",
    },
    {
      id: "clothing",
      title: vi ? "Trang phục" : "Clothing",
      verdict: clothVerdict,
      status: clothStatus,
      detail: clothDetail,
      metricsUsed: "temperature_2m, apparent_temperature",
    },
    {
      id: "garden",
      title: vi ? "Ngoài trời / Cây trồng" : "Outdoors / Garden",
      verdict: gardenVerdict,
      status: gardenStatus,
      detail: gardenDetail,
      metricsUsed: "precipitation_sum (48h), gusts, us_aqi",
    },
  ];
}
