"use client";

import {
  IconAir,
  IconArrowDownRight,
  IconArrowUpRight,
  IconCloud,
  IconDroplets,
  IconEye,
  IconGauge,
  IconMinus,
  IconSun,
  IconThermometer,
} from "@/components/icons/AtmosIcons";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { getMessages } from "@/config/i18n";
import { degreesToCompass } from "@/lib/calculations/units";
import {
  formatPercent,
  formatPressure,
  formatTemp,
  formatVisibility,
  formatWind,
} from "@/lib/formatters/weather";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type { HourlyForecast, WeatherSnapshot } from "@/types/weather";

type MetricTrend = "up" | "down" | "flat" | null;

function trendBetween(now: number | null, ahead: number | null, eps: number): MetricTrend {
  if (now === null || ahead === null) return null;
  const diff = ahead - now;
  if (Math.abs(diff) <= eps) return "flat";
  return diff > 0 ? "up" : "down";
}

function TrendGlyph({ trend }: { trend: MetricTrend }) {
  if (trend === "up") return <IconArrowUpRight className="h-3 w-3 text-temp" aria-hidden="true" />;
  if (trend === "down") return <IconArrowDownRight className="h-3 w-3 text-rain" aria-hidden="true" />;
  if (trend === "flat") return <IconMinus className="h-3 w-3 text-ink-muted" aria-hidden="true" />;
  return null;
}

export function ConditionsStrip({
  weather,
  activeHour,
  nextHour,
}: {
  weather: WeatherSnapshot;
  activeHour: HourlyForecast | null;
  nextHour: HourlyForecast | null;
}) {
  const locale = useAtmosStore((s) => s.locale);
  const units = useAtmosStore((s) => s.units);
  const msg = getMessages(locale);
  const t = msg.conditions;
  const st = msg.status;

  const humidity = activeHour?.humidity ?? weather.current.humidity;
  const wind = activeHour?.windSpeed ?? weather.current.windSpeed;
  const windDir = activeHour?.windDirection ?? weather.current.windDirection;
  const gusts = activeHour?.windGusts ?? weather.current.windGusts;
  const pressure = activeHour?.pressureMsl ?? weather.current.pressureMsl;
  const visibility = activeHour?.visibility ?? weather.current.visibility;
  const uv = activeHour?.uvIndex ?? weather.current.uvIndex;
  const dewPoint = activeHour?.dewPoint ?? weather.current.dewPoint;
  const cloudCover = activeHour?.cloudCover ?? weather.current.cloudCover;

  const items = [
    {
      id: "humidity",
      label: t.humidity,
      icon: IconDroplets,
      value: formatPercent(humidity),
      status:
        humidity === null
          ? t.missing
          : humidity < 40
          ? st.dry
          : humidity > 75
          ? st.humid
          : st.comfortable,
      tooltip: t.tooltips.humidity,
      trend: trendBetween(humidity, nextHour?.humidity ?? null, 3),
    },
    {
      id: "wind",
      label: t.wind,
      icon: IconAir,
      value: formatWind(wind, units.wind),
      status:
        wind === null
          ? t.missing
          : `${degreesToCompass(windDir, locale) ?? ""} · ${
              wind < 6
                ? st.calm
                : wind < 20
                ? st.breeze
                : wind < 38
                ? st.windy
                : st.strongWind
            }`,
      tooltip: t.tooltips.wind,
      trend: trendBetween(wind, nextHour?.windSpeed ?? null, 2.5),
    },
    {
      id: "gusts",
      label: t.gusts,
      icon: IconAir,
      value: formatWind(gusts, units.wind),
      status:
        gusts === null
          ? t.missing
          : gusts >= 45
          ? st.strongWind
          : gusts >= 25
          ? st.windy
          : st.calm,
      tooltip: t.tooltips.gusts,
      trend: trendBetween(gusts, nextHour?.windGusts ?? null, 4),
    },
    {
      id: "pressure",
      label: t.pressure,
      icon: IconGauge,
      value: formatPressure(pressure, units.pressure),
      status:
        pressure === null
          ? t.missing
          : nextHour?.pressureMsl != null
          ? nextHour.pressureMsl - pressure > 1
            ? st.rising
            : nextHour.pressureMsl - pressure < -1
            ? st.falling
            : st.steady
          : "MSL",
      tooltip: t.tooltips.pressure,
      trend: trendBetween(pressure, nextHour?.pressureMsl ?? null, 0.8),
    },
    {
      id: "visibility",
      label: t.visibility,
      icon: IconEye,
      value: formatVisibility(visibility, units.visibility),
      status:
        visibility === null
          ? t.missing
          : visibility >= 10000
          ? st.clear
          : visibility >= 4000
          ? st.moderate
          : st.poor,
      tooltip: t.tooltips.visibility,
      trend: trendBetween(visibility, nextHour?.visibility ?? null, 1500),
    },
    {
      id: "uv",
      label: t.uv,
      icon: IconSun,
      value: uv !== null ? uv.toFixed(1) : "—",
      status:
        uv === null
          ? t.missing
          : uv < 3
          ? st.low
          : uv < 6
          ? st.moderate
          : uv < 8
          ? st.high
          : uv < 11
          ? st.veryHigh
          : st.extreme,
      tooltip: t.tooltips.uv,
      trend: trendBetween(uv, nextHour?.uvIndex ?? null, 0.6),
    },
    {
      id: "dewPoint",
      label: t.dewPoint,
      icon: IconThermometer,
      value: formatTemp(dewPoint, units.temp, { decimals: 1 }),
      status:
        dewPoint === null
          ? t.missing
          : dewPoint > 20
          ? st.humid
          : dewPoint < 10
          ? st.dry
          : st.comfortable,
      tooltip: t.tooltips.dewPoint,
      trend: trendBetween(dewPoint, nextHour?.dewPoint ?? null, 1),
    },
    {
      id: "cloudCover",
      label: t.cloudCover,
      icon: IconCloud,
      value: formatPercent(cloudCover),
      status:
        cloudCover === null
          ? t.missing
          : cloudCover < 25
          ? st.clear
          : cloudCover < 75
          ? st.moderate
          : st.cloudy,
      tooltip: t.tooltips.cloudCover,
      trend: trendBetween(cloudCover, nextHour?.cloudCover ?? null, 8),
    },
  ];

  return (
    <section aria-label={t.title} className="atmos-panel overflow-hidden">
      <div className="grid grid-cols-2 divide-x divide-y divide-line sm:grid-cols-4 xl:grid-cols-8 xl:divide-y-0">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.id} className="flex flex-col justify-between p-4">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 text-ink-muted">
                  <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span className="truncate text-xs font-medium">{item.label}</span>
                </div>
                <InfoTooltip content={item.tooltip} label={item.label} />
              </div>
              <div className="mt-2.5 flex items-baseline gap-1.5">
                <span className="text-lg font-semibold text-ink tabular-nums">
                  {item.value}
                </span>
                <TrendGlyph trend={item.trend} />
              </div>
              <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                {item.status}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
