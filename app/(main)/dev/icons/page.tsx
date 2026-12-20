"use client";

import { useState } from "react";
import {
  ATMOS_ICON_REGISTRY,
  type AtmosIconCategory,
} from "@/components/icons/AtmosIcons";
import { AtmosLogo } from "@/components/ui/AtmosLogo";
import {
  WEATHER_ICON_CATALOG_SAMPLES,
  WeatherIcon,
} from "@/components/ui/WeatherIcon";

const SIZES = [16, 20, 24, 32] as const;
const CATEGORIES: { id: AtmosIconCategory; label: string }[] = [
  { id: "navigation", label: "Navigation & Structure" },
  { id: "actions", label: "Actions & Controls" },
  { id: "directions", label: "Directions & Trends" },
  { id: "status", label: "Status & Location" },
  { id: "environment", label: "Environment, Astronomy & Living" },
];

export default function PrivateIconCatalogPage() {
  const [size, setSize] = useState<number>(22);
  const [previewSurface, setPreviewSurface] = useState<"both" | "dark" | "light">("both");

  return (
    <div className="space-y-8 pb-12" data-testid="atmos-icon-catalog">
      <header className="surface-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-3">
          <AtmosLogo size={32} className="text-accent" />
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-accent">
              ATMOS Private QA Catalog · Zero Third-Party Icon Libraries
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Custom Vector Icon System ({ATMOS_ICON_REGISTRY.length} UI +{" "}
              {WEATHER_ICON_CATALOG_SAMPLES.length} Weather)
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1 rounded-xl border border-line bg-surface-2/60 p-1">
            {SIZES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSize(s)}
                className={
                  size === s
                    ? "rounded-lg bg-accent px-2.5 py-1 font-mono font-semibold text-canvas"
                    : "rounded-lg px-2.5 py-1 font-mono text-ink-muted hover:text-ink"
                }
              >
                {s}px
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-line bg-surface-2/60 p-1">
            {(["both", "dark", "light"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPreviewSurface(mode)}
                className={
                  previewSurface === mode
                    ? "rounded-lg bg-surface px-2.5 py-1 font-medium text-ink shadow-xs"
                    : "rounded-lg px-2.5 py-1 text-ink-muted hover:text-ink"
                }
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Meteorological Weather Icon Set */}
      <section className="surface-card space-y-4 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Meteorological Artwork (WeatherIcon.tsx)
            </h2>
            <p className="text-xs text-ink-muted">
              Đa sắc, chuẩn WMO, tương thích cả nền sáng &amp; tối, hiển thị cùng lúc ở 16 / 24 / 36px.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {WEATHER_ICON_CATALOG_SAMPLES.map((sample) => (
            <div
              key={sample.id}
              className="rounded-xl border border-line bg-surface-2/50 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                {previewSurface !== "light" && (
                  <div className="flex items-center gap-2.5 rounded-lg bg-[#0a1222] px-3 py-2 text-[#eaf2ff]">
                    <WeatherIcon code={sample.code} isDay={sample.isDay} className="h-4 w-4" />
                    <WeatherIcon code={sample.code} isDay={sample.isDay} className="h-6 w-6" />
                    <WeatherIcon code={sample.code} isDay={sample.isDay} className="h-9 w-9" />
                  </div>
                )}
                {previewSurface !== "dark" && (
                  <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-[#f6f9fc] px-3 py-2 text-[#0f172a]">
                    <WeatherIcon code={sample.code} isDay={sample.isDay} className="h-6 w-6" />
                  </div>
                )}
              </div>
              <p className="mt-2.5 text-xs font-medium text-ink">{sample.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* UI Icon Categories */}
      {CATEGORIES.map((cat) => {
        const items = ATMOS_ICON_REGISTRY.filter((i) => i.category === cat.id);
        return (
          <section key={cat.id} className="surface-card space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">
                {cat.label}{" "}
                <span className="font-mono text-xs text-ink-muted">({items.length})</span>
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {items.map((entry) => {
                const Icon = entry.Component;
                return (
                  <div
                    key={entry.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-surface-2/40 p-3"
                  >
                    <div className="flex items-center justify-around gap-2">
                      {previewSurface !== "light" && (
                        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#0b1324] text-[#eaf2ff]">
                          <Icon size={size} label={entry.name} />
                        </div>
                      )}
                      {previewSurface !== "dark" && (
                        <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-[#f7fafc] text-[#0f172a]">
                          <Icon size={size} label={entry.name} />
                        </div>
                      )}
                    </div>
                    <div className="text-center">
                      <p className="truncate font-mono text-[11px] font-medium text-ink">
                        {entry.name}
                      </p>
                      <p className="font-mono text-[10px] text-ink-muted">{entry.id}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
