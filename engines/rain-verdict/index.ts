import { getWmoDescriptor, isPrecipitationCode } from "@/config/wmo";
import { extractClockHHMM, formatLocalDateShort } from "@/lib/time/timezone";
import type {
  DailyForecast,
  HourlyForecast,
  Locale,
  WeatherSnapshot,
} from "@/types/weather";

export type RainLevel =
  | "none"
  | "unlikely"
  | "possible"
  | "likely"
  | "high"
  | "unavailable";

export type RainWindowSpan = {
  startLocal: string;
  endLocal: string;
  label: string; // e.g. "14:00–17:00"
  peakProbability: number;
  peakHourLocal: string;
  totalMm: number;
  hoursCount: number;
};

export type DayPartKey = "morning" | "afternoon" | "evening" | "night";

export type DayPartSummary = {
  key: DayPartKey;
  label: string;
  rangeLabel: string;
  hoursCount: number;
  tempAvg: number | null;
  tempMin: number | null;
  tempMax: number | null;
  feelsLikeAvg: number | null;
  humidityAvg: number | null;
  windMax: number | null;
  gustMax: number | null;
  rainProbAvg: number | null;
  rainProbPeak: number | null;
  precipSumMm: number | null;
  dominantCode: number | null;
  fogRisk: boolean;
  verdict: string;
};

export type RainVerdict = {
  level: RainLevel;
  badge: string;
  headline: string;
  detail: string;
  peakProbability: number | null;
  peakHourLocal: string | null;
  averageProbability: number | null;
  totalPrecipMm: number | null;
  precipTypeLabel: string;
  windows: RainWindowSpan[];
  fogRisk: boolean;
  fogNote: string | null;
  dayParts: DayPartSummary[];
};

export type DetailedDayReport = {
  date: string;
  daily: DailyForecast;
  rainVerdict: RainVerdict;
  diurnalSwingC: number | null;
  tempDeltaVsPrevMaxC: number | null;
  tempDeltaVsPrevMinC: number | null;
  hasHourlyBreakdown: boolean;
  commentary: string;
};

export type MultiDayOutlook = {
  horizonDays: number;
  rainyDaysCount: number;
  dryDaysCount: number;
  nextRainDay: {
    date: string;
    probMax: number | null;
    precipMm: number | null;
    wmoLabel: string;
  } | null;
  wettestDay: {
    date: string;
    probMax: number | null;
    precipMm: number;
    wmoLabel: string;
  } | null;
  coldestNight: {
    date: string;
    tempMin: number;
  } | null;
  warmestAfternoon: {
    date: string;
    tempMax: number;
  } | null;
  headline: string;
};

function hourOfLocalIso(localIso: string): number {
  const m = /T(\d{2}):/.exec(localIso);
  return m ? Number(m[1]) : 0;
}

function getPrecipVol(h: HourlyForecast): number | null {
  if (h.precipitation !== null) return h.precipitation;
  if (h.rain !== null || h.showers !== null || h.snowfall !== null) {
    return (h.rain ?? 0) + (h.showers ?? 0) + (h.snowfall ?? 0);
  }
  return null;
}

function avgOf(values: Array<number | null>): number | null {
  const valid = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

function maxOf(values: Array<number | null>): number | null {
  const valid = values.filter((v): v is number => v !== null && Number.isFinite(v));
  return valid.length > 0 ? Math.max(...valid) : null;
}

function minOf(values: Array<number | null>): number | null {
  const valid = values.filter((v): v is number => v !== null && Number.isFinite(v));
  return valid.length > 0 ? Math.min(...valid) : null;
}

function pickDominantCode(hours: HourlyForecast[]): number | null {
  if (hours.length === 0) return null;
  // Prefer precipitation or severe codes when present so we never hide rain behind clouds
  let worstPrecip: number | null = null;
  const freq = new Map<number, number>();
  for (const h of hours) {
    if (h.weatherCode === null) continue;
    const c = h.weatherCode;
    freq.set(c, (freq.get(c) ?? 0) + 1);
    if (isPrecipitationCode(c)) {
      if (worstPrecip === null || c > worstPrecip) worstPrecip = c;
    }
  }
  if (worstPrecip !== null) return worstPrecip;
  let best: number | null = null;
  let bestCount = -1;
  for (const [code, count] of freq) {
    if (count > bestCount) {
      best = code;
      bestCount = count;
    }
  }
  return best;
}

function hasDewPointFogRisk(hours: HourlyForecast[]): boolean {
  return hours.some((h) => {
    if (h.weatherCode === 45 || h.weatherCode === 48) return true;
    if (
      h.temperature !== null &&
      h.dewPoint !== null &&
      h.humidity !== null &&
      h.windSpeed !== null
    ) {
      const spread = h.temperature - h.dewPoint;
      return spread <= 2.2 && h.humidity >= 86 && h.windSpeed <= 12;
    }
    return false;
  });
}

function classifyRainLevel(params: {
  peakProb: number | null;
  totalMm: number | null;
  hasPrecipCode: boolean;
}): RainLevel {
  const { peakProb, totalMm, hasPrecipCode } = params;
  if (peakProb === null && totalMm === null) return "unavailable";
  const p = peakProb ?? 0;
  const mm = totalMm ?? 0;

  // Guard against extended-range divergence where deterministic mm spikes while probability stays low
  if (peakProb !== null && p < 25 && mm >= 2.0) return "possible";

  if (mm >= 5 && p >= 50) return "high";
  if (p >= 75 && mm >= 1.5) return "high";
  if (p >= 60 || (mm >= 2.0 && p >= 30)) return "likely";
  if (p >= 35 || mm >= 0.3 || (hasPrecipCode && mm >= 0.1)) return "possible";
  if (p >= 15 || mm > 0 || hasPrecipCode) return "unlikely";
  return "none";
}

function levelBadge(level: RainLevel, locale: Locale): string {
  if (locale === "vi") {
    switch (level) {
      case "none":
        return "Không mưa";
      case "unlikely":
        return "Ít khả năng mưa";
      case "possible":
        return "Có thể có mưa";
      case "likely":
        return "Khả năng mưa cao";
      case "high":
        return "Mưa rõ rệt";
      default:
        return "Thiếu dữ liệu";
    }
  }
  switch (level) {
    case "none":
      return "Dry";
    case "unlikely":
      return "Low chance";
    case "possible":
      return "Rain possible";
    case "likely":
      return "Rain likely";
    case "high":
      return "High rain";
    default:
      return "Unavailable";
  }
}

function extractRainWindows(hours: HourlyForecast[]): RainWindowSpan[] {
  const spans: RainWindowSpan[] = [];
  let active: HourlyForecast[] = [];

  const flush = () => {
    if (active.length === 0) return;
    const first = active[0]!;
    const last = active[active.length - 1]!;
    let peakProb = 0;
    let peakHourLocal = first.time;
    let totalMm = 0;
    for (const h of active) {
      const p = h.precipitationProbability ?? 0;
      if (p > peakProb) {
        peakProb = p;
        peakHourLocal = h.time;
      }
      totalMm += getPrecipVol(h) ?? 0;
    }
    const startClock = extractClockHHMM(first.time);
    const endHour = (hourOfLocalIso(last.time) + 1) % 24;
    const endClock = `${String(endHour).padStart(2, "0")}:00`;
    spans.push({
      startLocal: first.time,
      endLocal: last.time,
      label: `${startClock}–${endClock}`,
      peakProbability: Math.round(peakProb),
      peakHourLocal,
      totalMm: Number(totalMm.toFixed(1)),
      hoursCount: active.length,
    });
    active = [];
  };

  for (const h of hours) {
    const vol = getPrecipVol(h) ?? 0;
    const prob = h.precipitationProbability ?? 0;
    const wet = prob >= 30 || vol >= 0.1 || isPrecipitationCode(h.weatherCode);
    if (wet) {
      active.push(h);
    } else {
      flush();
    }
  }
  flush();
  return spans;
}

function buildDayParts(hours: HourlyForecast[], locale: Locale): DayPartSummary[] {
  const defs: Array<{
    key: DayPartKey;
    label: string;
    rangeLabel: string;
    match: (hr: number) => boolean;
  }> = [
    {
      key: "morning",
      label: locale === "vi" ? "Sáng" : "Morning",
      rangeLabel: "05–11h",
      match: (hr) => hr >= 5 && hr < 11,
    },
    {
      key: "afternoon",
      label: locale === "vi" ? "Trưa–Chiều" : "Afternoon",
      rangeLabel: "11–17h",
      match: (hr) => hr >= 11 && hr < 17,
    },
    {
      key: "evening",
      label: locale === "vi" ? "Tối" : "Evening",
      rangeLabel: "17–22h",
      match: (hr) => hr >= 17 && hr < 22,
    },
    {
      key: "night",
      label: locale === "vi" ? "Đêm" : "Night",
      rangeLabel: "22–05h",
      match: (hr) => hr >= 22 || hr < 5,
    },
  ];

  return defs.map((def) => {
    const slice = hours.filter((h) => def.match(hourOfLocalIso(h.time)));
    const tempAvg = avgOf(slice.map((h) => h.temperature));
    const tempMin = minOf(slice.map((h) => h.temperature));
    const tempMax = maxOf(slice.map((h) => h.temperature));
    const feelsLikeAvg = avgOf(slice.map((h) => h.feelsLike));
    const humidityAvg = avgOf(slice.map((h) => h.humidity));
    const windMax = maxOf(slice.map((h) => h.windSpeed));
    const gustMax = maxOf(slice.map((h) => h.windGusts));
    const rainProbAvg = avgOf(slice.map((h) => h.precipitationProbability));
    const rainProbPeak = maxOf(slice.map((h) => h.precipitationProbability));
    const vols = slice.map(getPrecipVol).filter((v): v is number => v !== null);
    const precipSumMm =
      vols.length > 0 ? Number(vols.reduce((a, b) => a + b, 0).toFixed(1)) : null;
    const dominantCode = pickDominantCode(slice);
    const fogRisk = hasDewPointFogRisk(slice);

    const lvl = classifyRainLevel({
      peakProb: rainProbPeak,
      totalMm: precipSumMm,
      hasPrecipCode: slice.some((h) => isPrecipitationCode(h.weatherCode)),
    });

    let verdict = "—";
    if (slice.length > 0) {
      if (locale === "vi") {
        if (lvl === "high") {
          verdict = `Mưa rõ (${(precipSumMm ?? 0).toFixed(1)} mm)`;
        } else if (lvl === "likely") {
          verdict = `Khả năng mưa cao (${Math.round(rainProbPeak ?? 0)}%)`;
        } else if (lvl === "possible") {
          verdict = `Có thể mưa rải rác (${Math.round(rainProbPeak ?? 0)}%)`;
        } else if (fogRisk) {
          verdict = "Tạnh ráo, có sương ẩm";
        } else if (tempAvg !== null && tempAvg <= 12) {
          verdict = "Khô ráo, trời rét";
        } else if (tempAvg !== null && tempAvg <= 17) {
          verdict = "Khô ráo, se lạnh";
        } else {
          verdict = "Khô ráo";
        }
      } else {
        if (lvl === "high") verdict = `Heavy/steady rain (${(precipSumMm ?? 0).toFixed(1)} mm)`;
        else if (lvl === "likely") verdict = `Rain likely (${Math.round(rainProbPeak ?? 0)}%)`;
        else if (lvl === "possible") verdict = `Spotty rain (${Math.round(rainProbPeak ?? 0)}%)`;
        else if (fogRisk) verdict = "Dry with mist/fog";
        else verdict = "Dry";
      }
    }

    return {
      key: def.key,
      label: def.label,
      rangeLabel: def.rangeLabel,
      hoursCount: slice.length,
      tempAvg: tempAvg !== null ? Number(tempAvg.toFixed(1)) : null,
      tempMin: tempMin !== null ? Number(tempMin.toFixed(1)) : null,
      tempMax: tempMax !== null ? Number(tempMax.toFixed(1)) : null,
      feelsLikeAvg: feelsLikeAvg !== null ? Number(feelsLikeAvg.toFixed(1)) : null,
      humidityAvg: humidityAvg !== null ? Math.round(humidityAvg) : null,
      windMax: windMax !== null ? Number(windMax.toFixed(1)) : null,
      gustMax: gustMax !== null ? Number(gustMax.toFixed(1)) : null,
      rainProbAvg: rainProbAvg !== null ? Math.round(rainProbAvg) : null,
      rainProbPeak: rainProbPeak !== null ? Math.round(rainProbPeak) : null,
      precipSumMm,
      dominantCode,
      fogRisk,
      verdict,
    };
  });
}

export function evaluateRainVerdict(
  hours: HourlyForecast[],
  locale: Locale,
  fallbackDaily?: DailyForecast
): RainVerdict {
  const hasHours = hours.length > 0;
  let peakProb: number | null = null;
  let peakHourLocal: string | null = null;
  let probSum = 0;
  let probCount = 0;
  let mmSum = 0;
  let mmCount = 0;
  let hasPrecipCode = false;
  let worstPrecipCode: number | null = null;

  for (const h of hours) {
    if (h.precipitationProbability !== null) {
      probSum += h.precipitationProbability;
      probCount += 1;
      if (peakProb === null || h.precipitationProbability > peakProb) {
        peakProb = h.precipitationProbability;
        peakHourLocal = h.time;
      }
    }
    const vol = getPrecipVol(h);
    if (vol !== null) {
      mmSum += vol;
      mmCount += 1;
    }
    if (isPrecipitationCode(h.weatherCode)) {
      hasPrecipCode = true;
      if (
        h.weatherCode !== null &&
        (worstPrecipCode === null || h.weatherCode > worstPrecipCode)
      ) {
        worstPrecipCode = h.weatherCode;
      }
    }
  }

  // Fallback to daily fields when hourly slice isn't available for outer days
  if (!hasHours && fallbackDaily) {
    peakProb = fallbackDaily.precipitationProbabilityMax;
    mmSum = fallbackDaily.precipitationSum ?? 0;
    mmCount = fallbackDaily.precipitationSum !== null ? 1 : 0;
    hasPrecipCode = isPrecipitationCode(fallbackDaily.weatherCode);
    worstPrecipCode = hasPrecipCode ? fallbackDaily.weatherCode : null;
  }

  const averageProbability =
    probCount > 0 ? Math.round(probSum / probCount) : null;
  const totalPrecipMm = mmCount > 0 ? Number(mmSum.toFixed(1)) : null;

  const level = classifyRainLevel({
    peakProb,
    totalMm: totalPrecipMm,
    hasPrecipCode,
  });

  const windows = hasHours ? extractRainWindows(hours) : [];
  const fogRisk = hasHours ? hasDewPointFogRisk(hours) : false;

  const precipTypeLabel =
    worstPrecipCode !== null
      ? getWmoDescriptor(worstPrecipCode).label[locale]
      : locale === "vi"
      ? totalPrecipMm && totalPrecipMm > 0
        ? "Mưa nhẹ"
        : "Khô ráo"
      : totalPrecipMm && totalPrecipMm > 0
      ? "Light rain"
      : "Dry";

  const topWindow = [...windows].sort((a, b) => b.totalMm - a.totalMm || b.peakProbability - a.peakProbability)[0];

  let headline = "";
  let detail = "";

  if (locale === "vi") {
    switch (level) {
      case "none":
        headline = "Không mưa, trời khô ráo";
        detail = `Xác suất cao nhất ${peakProb ?? 0}%, tổng lượng dự kiến ${(totalPrecipMm ?? 0).toFixed(1)} mm. Có thể sinh hoạt hoặc phơi đồ bình thường.`;
        break;
      case "unlikely":
        headline = "Rất ít khả năng mưa";
        detail = `Xác suất đỉnh khoảng ${peakProb ?? 0}%, lượng mưa không đáng kể (${(totalPrecipMm ?? 0).toFixed(1)} mm). Gần như tạnh ráo.`;
        break;
      case "possible":
        if (peakProb !== null && peakProb < 25 && (totalPrecipMm ?? 0) >= 2) {
          headline = `Chưa chắc chắn (tất định ${(totalPrecipMm ?? 0).toFixed(1)} mm nhưng xác suất chỉ ${peakProb}%)`;
          detail = `Số liệu hạn xa có độ phân tán cao giữa lượng mưa mô hình và xác suất mưa — cần kiểm tra lại khi gần ngày hơn.`;
        } else {
          headline = topWindow
            ? `Có thể có ${precipTypeLabel.toLowerCase()} (${topWindow.label})`
            : `Có thể có ${precipTypeLabel.toLowerCase()}`;
          detail = topWindow
            ? `Xác suất tập trung quanh ${topWindow.label} (đỉnh ${topWindow.peakProbability}% lúc ${extractClockHHMM(topWindow.peakHourLocal)}, ước tính ${(totalPrecipMm ?? 0).toFixed(1)} mm).`
            : `Xác suất đỉnh ${peakProb ?? 0}%, tổng lượng ước tính ${(totalPrecipMm ?? 0).toFixed(1)} mm.`;
        }
        break;
      case "likely":
        headline = topWindow
          ? `Khả năng mưa cao (${topWindow.label})`
          : `Khả năng mưa cao (${precipTypeLabel.toLowerCase()})`;
        detail = `Xác suất đạt đỉnh ${peakProb ?? 0}%${peakHourLocal ? ` khoảng ${extractClockHHMM(peakHourLocal)}` : ""}, tổng lượng dự kiến ${(totalPrecipMm ?? 0).toFixed(1)} mm. Nên mang áo mưa khi ra ngoài.`;
        break;
      case "high":
        headline = `Mưa rõ rệt · ${precipTypeLabel}`;
        detail = `Xác suất cao nhất ${peakProb ?? 0}%${topWindow ? `, kéo dài trọng tâm ${topWindow.label}` : ""}, tổng lượng mưa ~${(totalPrecipMm ?? 0).toFixed(1)} mm. Cần theo dõi sát radar trước khi di chuyển.`;
        break;
      default:
        headline = "Chưa đủ dữ liệu lượng mưa";
        detail = "Nguồn hiện tại chưa trả đủ biến xác suất và lượng mưa cho khoảng giờ này.";
    }
  } else {
    switch (level) {
      case "none":
        headline = "Dry — no rain expected";
        detail = `Peak chance ${peakProb ?? 0}%, projected volume ${(totalPrecipMm ?? 0).toFixed(1)} mm.`;
        break;
      case "unlikely":
        headline = "Very low rain risk";
        detail = `Peak chance ${peakProb ?? 0}%, negligible rainfall (${(totalPrecipMm ?? 0).toFixed(1)} mm).`;
        break;
      case "possible":
        headline = topWindow
          ? `${precipTypeLabel} possible (${topWindow.label})`
          : `${precipTypeLabel} possible`;
        detail = `Peak chance ${peakProb ?? 0}%, estimated total ${(totalPrecipMm ?? 0).toFixed(1)} mm.`;
        break;
      case "likely":
        headline = topWindow
          ? `Rain likely (${topWindow.label})`
          : `Rain likely (${precipTypeLabel})`;
        detail = `Probability peaks at ${peakProb ?? 0}%, totaling ~${(totalPrecipMm ?? 0).toFixed(1)} mm.`;
        break;
      case "high":
        headline = `Notable rain · ${precipTypeLabel}`;
        detail = `Peak chance ${peakProb ?? 0}%, total ~${(totalPrecipMm ?? 0).toFixed(1)} mm. Check radar before travel.`;
        break;
      default:
        headline = "Insufficient rain data";
        detail = "Upstream forecast did not include precipitation inputs for this window.";
    }
  }

  const fogNote = fogRisk
    ? locale === "vi"
      ? "Chênh lệch nhiệt độ và điểm sương nhỏ kèm ẩm cao, gió nhẹ: dễ xuất hiện sương mù hoặc mù ẩm vào sáng sớm / đêm muộn."
      : "Small temperature–dew point spread with high humidity and calm winds: morning/late-night mist is plausible."
    : null;

  return {
    level,
    badge: levelBadge(level, locale),
    headline,
    detail,
    peakProbability: peakProb !== null ? Math.round(peakProb) : null,
    peakHourLocal,
    averageProbability,
    totalPrecipMm,
    precipTypeLabel,
    windows,
    fogRisk,
    fogNote,
    dayParts: hasHours ? buildDayParts(hours, locale) : [],
  };
}

export function buildMultiDayReport(
  weather: WeatherSnapshot,
  locale: Locale
): DetailedDayReport[] {
  const byDate = new Map<string, HourlyForecast[]>();
  for (const h of weather.hourly) {
    const dateKey = h.time.slice(0, 10);
    const list = byDate.get(dateKey);
    if (list) list.push(h);
    else byDate.set(dateKey, [h]);
  }

  return weather.daily.map((daily, idx) => {
    const dayHours = byDate.get(daily.date) ?? [];
    const prev = idx > 0 ? weather.daily[idx - 1] : undefined;
    const rainVerdict = evaluateRainVerdict(dayHours, locale, daily);

    const diurnalSwingC =
      daily.tempMax !== null && daily.tempMin !== null
        ? Number((daily.tempMax - daily.tempMin).toFixed(1))
        : null;
    const tempDeltaVsPrevMaxC =
      prev && prev.tempMax !== null && daily.tempMax !== null
        ? Number((daily.tempMax - prev.tempMax).toFixed(1))
        : null;
    const tempDeltaVsPrevMinC =
      prev && prev.tempMin !== null && daily.tempMin !== null
        ? Number((daily.tempMin - prev.tempMin).toFixed(1))
        : null;

    // Grounded plain-language commentary strictly derived from actual variables
    const notes: string[] = [];
    if (locale === "vi") {
      notes.push(rainVerdict.headline + ".");
      if (tempDeltaVsPrevMinC !== null && tempDeltaVsPrevMinC <= -2.5) {
        notes.push(
          `Nhiệt độ đêm/sáng sớm hạ ${Math.abs(tempDeltaVsPrevMinC).toFixed(1)}°C so với hôm trước.`
        );
      } else if (tempDeltaVsPrevMaxC !== null && tempDeltaVsPrevMaxC >= 3) {
        notes.push(
          `Trưa chiều ấm lên +${tempDeltaVsPrevMaxC.toFixed(1)}°C so với hôm trước.`
        );
      } else if (daily.tempMin !== null && daily.tempMin <= 11) {
        notes.push("Đêm và sáng sớm rét sâu, cần giữ ấm.");
      }
      if (diurnalSwingC !== null && diurnalSwingC >= 8) {
        notes.push(`Biên độ nhiệt ngày–đêm lớn (${diurnalSwingC.toFixed(1)}°C).`);
      }
      if (daily.windGustsMax !== null && daily.windGustsMax >= 35) {
        notes.push(`Gió giật mạnh có thể đạt ${Math.round(daily.windGustsMax)} km/h.`);
      }
      if (rainVerdict.fogRisk) {
        notes.push("Lưu ý sương mù/ẩm vào sáng sớm.");
      }
    } else {
      notes.push(rainVerdict.headline + ".");
      if (tempDeltaVsPrevMinC !== null && tempDeltaVsPrevMinC <= -2.5) {
        notes.push(`Overnight low drops ${Math.abs(tempDeltaVsPrevMinC).toFixed(1)}°C vs previous day.`);
      } else if (tempDeltaVsPrevMaxC !== null && tempDeltaVsPrevMaxC >= 3) {
        notes.push(`Daytime high rises +${tempDeltaVsPrevMaxC.toFixed(1)}°C vs previous day.`);
      }
      if (diurnalSwingC !== null && diurnalSwingC >= 8) {
        notes.push(`Wide day–night swing (${diurnalSwingC.toFixed(1)}°C).`);
      }
      if (daily.windGustsMax !== null && daily.windGustsMax >= 35) {
        notes.push(`Gusts up to ${Math.round(daily.windGustsMax)} km/h.`);
      }
    }

    return {
      date: daily.date,
      daily,
      rainVerdict,
      diurnalSwingC,
      tempDeltaVsPrevMaxC,
      tempDeltaVsPrevMinC,
      hasHourlyBreakdown: dayHours.length >= 6,
      commentary: notes.join(" "),
    };
  });
}

export function buildMultiDayOutlook(
  reports: DetailedDayReport[],
  locale: Locale
): MultiDayOutlook {
  const rainy = reports.filter(
    (r) =>
      r.rainVerdict.level === "possible" ||
      r.rainVerdict.level === "likely" ||
      r.rainVerdict.level === "high"
  );
  const dry = reports.filter(
    (r) => r.rainVerdict.level === "none" || r.rainVerdict.level === "unlikely"
  );

  const firstRain = rainy[0] ?? null;
  const wettest = [...reports]
    .filter((r) => (r.rainVerdict.totalPrecipMm ?? 0) > 0)
    .sort((a, b) => (b.rainVerdict.totalPrecipMm ?? 0) - (a.rainVerdict.totalPrecipMm ?? 0))[0] ?? null;

  const coldest = [...reports]
    .filter((r) => r.daily.tempMin !== null)
    .sort((a, b) => (a.daily.tempMin ?? 99) - (b.daily.tempMin ?? 99))[0] ?? null;
  const warmest = [...reports]
    .filter((r) => r.daily.tempMax !== null)
    .sort((a, b) => (b.daily.tempMax ?? -99) - (a.daily.tempMax ?? -99))[0] ?? null;

  let headline = "";
  if (locale === "vi") {
    if (reports.length === 0) {
      headline = "Chưa có dữ liệu dự báo nhiều ngày.";
    } else if (rainy.length === 0) {
      headline = `Trong ${reports.length} ngày tới dự báo khô ráo, chưa thấy ngày nào có xác suất mưa rõ rệt.`;
    } else {
      const nextPart = firstRain
        ? `Đợt mưa gần nhất có thể xuất hiện vào ${formatLocalDateShort(firstRain.date, "vi")} (${firstRain.daily.precipitationProbabilityMax ?? 0}%, ${(firstRain.rainVerdict.totalPrecipMm ?? 0).toFixed(1)} mm)`
        : "";
      const wetPart =
        wettest && wettest.date !== firstRain?.date
          ? `; mưa lớn nhất vào ${formatLocalDateShort(wettest.date, "vi")} (~${(wettest.rainVerdict.totalPrecipMm ?? 0).toFixed(1)} mm, ${wettest.daily.precipitationProbabilityMax ?? 0}%)`
          : "";
      headline = `Trong ${reports.length} ngày tới: ${dry.length} ngày tạnh ráo, ${rainy.length} ngày có nguy cơ mưa. ${nextPart}${wetPart}.`;
    }
  } else {
    if (reports.length === 0) {
      headline = "No multi-day forecast data available.";
    } else if (rainy.length === 0) {
      headline = `All ${reports.length} forecast days look mostly dry with no notable rain signals.`;
    } else {
      const nextPart = firstRain
        ? `Next rain window appears around ${formatLocalDateShort(firstRain.date, "en")} (${firstRain.daily.precipitationProbabilityMax ?? 0}%, ${(firstRain.rainVerdict.totalPrecipMm ?? 0).toFixed(1)} mm)`
        : "";
      const wetPart =
        wettest && wettest.date !== firstRain?.date
          ? `; wettest day ${formatLocalDateShort(wettest.date, "en")} (~${(wettest.rainVerdict.totalPrecipMm ?? 0).toFixed(1)} mm)`
          : "";
      headline = `Next ${reports.length} days: ${dry.length} dry, ${rainy.length} with rain risk. ${nextPart}${wetPart}.`;
    }
  }

  return {
    horizonDays: reports.length,
    rainyDaysCount: rainy.length,
    dryDaysCount: dry.length,
    nextRainDay: firstRain
      ? {
          date: firstRain.date,
          probMax: firstRain.daily.precipitationProbabilityMax,
          precipMm: firstRain.rainVerdict.totalPrecipMm,
          wmoLabel: getWmoDescriptor(firstRain.daily.weatherCode).label[locale],
        }
      : null,
    wettestDay: wettest
      ? {
          date: wettest.date,
          probMax: wettest.daily.precipitationProbabilityMax,
          precipMm: wettest.rainVerdict.totalPrecipMm ?? 0,
          wmoLabel: getWmoDescriptor(wettest.daily.weatherCode).label[locale],
        }
      : null,
    coldestNight:
      coldest && coldest.daily.tempMin !== null
        ? { date: coldest.date, tempMin: coldest.daily.tempMin }
        : null,
    warmestAfternoon:
      warmest && warmest.daily.tempMax !== null
        ? { date: warmest.date, tempMax: warmest.daily.tempMax }
        : null,
    headline,
  };
}
