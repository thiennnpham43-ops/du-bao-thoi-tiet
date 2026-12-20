"use client";

import {
  IconAir,
  IconArrowRight,
  IconMoon,
  IconRadar,
  IconSunrise,
  IconSunset,
} from "@/components/icons/AtmosIcons";
import Link from "next/link";
import { useMemo } from "react";
import { getMessages } from "@/config/i18n";
import {
  computeSolarContext,
  estimateSkyVisibility,
  getMoonPhaseLabel,
} from "@/lib/calculations/astronomy";
import { extractClockHHMM } from "@/lib/time/timezone";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type { AirQualitySnapshot, WeatherSnapshot } from "@/types/weather";

export function EnvSkySnapshot({
  weather,
  airQuality,
}: {
  weather: WeatherSnapshot;
  airQuality: AirQualitySnapshot | null;
}) {
  const locale = useAtmosStore((s) => s.locale);
  const t = getMessages(locale).home;

  const today = weather.daily[0];
  const solar = useMemo(
    () =>
      computeSolarContext(
        new Date(),
        weather.location.latitude,
        weather.location.longitude
      ),
    [weather.location.latitude, weather.location.longitude]
  );

  const currentCloudCover = weather.current.cloudCover;
  const currentVisibility = weather.current.visibility;
  const skyEst = useMemo(
    () =>
      estimateSkyVisibility({
        cloudCover: currentCloudCover,
        moonFraction: solar.moonFraction,
        visibilityM: currentVisibility,
      }),
    [currentCloudCover, solar.moonFraction, currentVisibility]
  );

  const usAqi = airQuality?.current.usAqi ?? null;
  const euAqi = airQuality?.current.europeanAqi ?? null;
  const aqiPct = usAqi !== null ? Math.min(100, (usAqi / 250) * 100) : 0;

  // Approximate sun progress along arc from altitude
  const sunProgress = Math.max(0, Math.min(1, (solar.altitudeDeg + 6) / 76));

  return (
    <section className="atmos-panel flex flex-col justify-between gap-5 p-5">
      <div>
        <h2 className="text-base font-semibold text-ink">{t.envSkyTitle}</h2>

        {/* Air Quality compact readout */}
        <div className="mt-4 rounded-xl border border-line bg-surface-2/50 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-2">
              <IconAir className="h-3.5 w-3.5 text-accent" />
              US AQI · EAQI
            </span>
            <Link
              href="/air-quality"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
            >
              <span>{t.openAirQuality}</span>
              <IconArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="mt-3 flex items-baseline gap-4 tabular-nums">
            <div>
              <span className="text-2xl font-semibold text-ink">
                {usAqi !== null ? Math.round(usAqi) : "—"}
              </span>
              <span className="ml-1.5 text-[11px] text-ink-muted">US AQI</span>
            </div>
            <div className="border-l border-line pl-4">
              <span className="text-lg font-medium text-ink-2">
                {euAqi !== null ? Math.round(euAqi) : "—"}
              </span>
              <span className="ml-1.5 text-[11px] text-ink-muted">EAQI</span>
            </div>
          </div>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${aqiPct}%`,
                background:
                  usAqi === null
                    ? "transparent"
                    : usAqi <= 50
                    ? "var(--atmos-ok)"
                    : usAqi <= 100
                    ? "var(--atmos-temp)"
                    : usAqi <= 150
                    ? "var(--atmos-warning)"
                    : "var(--atmos-critical)",
              }}
            />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-xs tabular-nums">
            <div>
              <span className="text-ink-muted">PM2.5</span>
              <p className="font-mono font-medium text-ink">
                {airQuality?.current.pm2_5 != null
                  ? `${airQuality.current.pm2_5.toFixed(1)}`
                  : "—"}
              </p>
            </div>
            <div>
              <span className="text-ink-muted">PM10</span>
              <p className="font-mono font-medium text-ink">
                {airQuality?.current.pm10 != null
                  ? `${airQuality.current.pm10.toFixed(1)}`
                  : "—"}
              </p>
            </div>
            <div>
              <span className="text-ink-muted">O₃</span>
              <p className="font-mono font-medium text-ink">
                {airQuality?.current.ozone != null
                  ? `${airQuality.current.ozone.toFixed(0)}`
                  : "—"}
              </p>
            </div>
          </div>
        </div>

        {/* Sun arc & Moon readout */}
        <div className="mt-4 rounded-xl border border-line bg-surface-2/50 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-2">
              <IconMoon className="h-3.5 w-3.5 text-accent" />
              {getMoonPhaseLabel(solar.moonPhase, locale)} ·{" "}
              {Math.round(solar.moonFraction * 100)}%
            </span>
            <Link
              href="/astronomy"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
            >
              <span>{t.openAstronomy}</span>
              <IconArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <svg viewBox="0 0 260 88" className="mt-3 h-[76px] w-full" aria-hidden="true">
            <line
              x1="12"
              y1="72"
              x2="248"
              y2="72"
              stroke="var(--atmos-border-strong)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <path
              d="M 24 72 Q 130 -4 236 72"
              fill="none"
              stroke="var(--atmos-temp)"
              strokeWidth="1.75"
              strokeOpacity="0.45"
            />
            {solar.altitudeDeg > -6 ? (
              <circle
                cx={24 + sunProgress * 212}
                cy={72 - Math.sin(sunProgress * Math.PI) * 38}
                r="5.5"
                fill="var(--atmos-temp)"
              />
            ) : null}
          </svg>

          <div className="flex items-center justify-between text-xs text-ink-2 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <IconSunrise className="h-3.5 w-3.5 text-temp" />
              {extractClockHHMM(today?.sunrise ?? null)}
            </span>
            <span className="font-mono text-[11px] text-ink-muted">
              {locale === "vi" ? "Ước tính quang bầu trời" : "Sky est."}:{" "}
              {skyEst.score !== null ? `${skyEst.score}/100` : "—"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <IconSunset className="h-3.5 w-3.5 text-warn" />
              {extractClockHHMM(today?.sunset ?? null)}
            </span>
          </div>
        </div>
      </div>

      {/* Quick link to live radar */}
      <Link
        href="/radar"
        className="flex items-center justify-between rounded-xl border border-line bg-surface-2/40 px-4 py-3 text-xs font-medium text-ink transition-colors hover:border-accent/45 hover:bg-accent-soft"
      >
        <span className="inline-flex items-center gap-2">
          <IconRadar className="h-4 w-4 text-accent" />
          <span>{t.openRadar}</span>
        </span>
        <IconArrowRight className="h-3.5 w-3.5 text-ink-muted" />
      </Link>
    </section>
  );
}
