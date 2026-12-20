"use client";

import { useEffect, useRef, useState } from "react";
import { degreesToCompass, shortestAngleDelta } from "@/lib/calculations/units";
import { formatWind } from "@/lib/formatters/weather";
import type { Locale, WindUnit } from "@/types/weather";

export function WindCompass({
  directionDeg,
  speedKmh,
  gustKmh,
  unit,
  locale,
}: {
  directionDeg: number | null;
  speedKmh: number | null;
  gustKmh: number | null;
  unit: WindUnit;
  locale: Locale;
}) {
  const angleRef = useRef<number>(directionDeg ?? 0);
  const [displayAngle, setDisplayAngle] = useState<number>(directionDeg ?? 0);

  useEffect(() => {
    if (directionDeg === null) return;
    const delta = shortestAngleDelta(angleRef.current, directionDeg);
    angleRef.current += delta;
    setDisplayAngle(angleRef.current);
  }, [directionDeg]);

  const labels =
    locale === "vi"
      ? { n: "B", e: "Đ", s: "N", w: "T" }
      : { n: "N", e: "E", s: "S", w: "W" };

  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div className="relative h-44 w-44">
        <svg viewBox="0 0 180 180" className="h-full w-full" aria-hidden="true">
          <circle
            cx="90"
            cy="90"
            r="74"
            fill="none"
            stroke="var(--atmos-border-strong)"
            strokeWidth="1.2"
          />
          <circle
            cx="90"
            cy="90"
            r="60"
            fill="none"
            stroke="var(--atmos-border)"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
          {Array.from({ length: 24 }).map((_, i) => {
            const rad = (i * 15 * Math.PI) / 180;
            const major = i % 6 === 0;
            const r1 = major ? 65 : 70;
            const r2 = 74;
            return (
              <line
                key={i}
                x1={90 + Math.sin(rad) * r1}
                y1={90 - Math.cos(rad) * r1}
                x2={90 + Math.sin(rad) * r2}
                y2={90 - Math.cos(rad) * r2}
                stroke={major ? "var(--atmos-text-secondary)" : "var(--atmos-border-strong)"}
                strokeWidth={major ? 1.8 : 1}
              />
            );
          })}
          <text x="90" y="13" textAnchor="middle" fill="var(--atmos-text-secondary)" fontSize="11" fontWeight="600">
            {labels.n}
          </text>
          <text x="169" y="94" textAnchor="middle" fill="var(--atmos-text-secondary)" fontSize="11" fontWeight="600">
            {labels.e}
          </text>
          <text x="90" y="175" textAnchor="middle" fill="var(--atmos-text-secondary)" fontSize="11" fontWeight="600">
            {labels.s}
          </text>
          <text x="11" y="94" textAnchor="middle" fill="var(--atmos-text-secondary)" fontSize="11" fontWeight="600">
            {labels.w}
          </text>

          {/* Animated shortest-path wind direction arrow */}
          {directionDeg !== null ? (
            <g
              style={{
                transformOrigin: "90px 90px",
                transform: `rotate(${displayAngle}deg)`,
                transition: "transform 650ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              <line
                x1="90"
                y1="142"
                x2="90"
                y2="34"
                stroke="var(--atmos-accent)"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <polygon points="90,26 83,42 97,42" fill="var(--atmos-accent)" />
              <circle cx="90" cy="142" r="4" fill="var(--atmos-surface)" stroke="var(--atmos-accent)" strokeWidth="2" />
            </g>
          ) : null}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center rounded-full pointer-events-none">
          <div className="rounded-full bg-surface/90 px-3 py-1.5 text-center backdrop-blur-xs">
            <p className="text-base font-semibold text-ink tabular-nums">
              {formatWind(speedKmh, unit, 1)}
            </p>
            <p className="font-mono text-[10px] text-ink-muted tabular-nums">
              {directionDeg !== null
                ? `${Math.round(directionDeg)}° ${degreesToCompass(directionDeg, locale) ?? ""}`
                : "—"}
            </p>
          </div>
        </div>
      </div>

      <p className="text-xs text-ink-2 tabular-nums">
        {locale === "vi" ? "Gió giật" : "Gusts"}:{" "}
        <span className="font-semibold text-ink">{formatWind(gustKmh, unit, 1)}</span>
      </p>
    </div>
  );
}
