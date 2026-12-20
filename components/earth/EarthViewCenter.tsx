"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import {
  IconCloud,
  IconGlobe,
  IconMapPin,
  IconPause,
  IconPlay,
  IconReset,
} from "@/components/icons/AtmosIcons";
import { LocationSearch } from "@/components/layout/LocationSearch";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { APP_CONFIG } from "@/config/app";
import { getWmoDescriptor } from "@/config/wmo";
import type { GlobeMarkerDatum } from "@/engines/globe/EarthCanvas";
import { getGraphicsController } from "@/engines/graphics/controller";
import { useActiveGraphicsSpec } from "@/hooks/useGraphicsController";
import {
  convertPrecip,
  convertWind,
  formatPrecipUnit,
  formatWindUnit,
} from "@/lib/calculations/units";
import { formatTemp, formatWind } from "@/lib/formatters/weather";
import { formatCoordinates } from "@/lib/time/timezone";
import {
  useMultiCityAirQuality,
  useMultiCityWeather,
  useWeatherQuery,
} from "@/hooks/useWeatherData";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type { LocationRef } from "@/types/weather";
import { cn } from "@/lib/utils";

const DynamicEarthCanvas = dynamic(
  () => import("@/engines/globe/EarthCanvas").then((m) => m.EarthCanvas),
  { ssr: false }
);

type GlobeLayer = "satellite" | "atmosphere" | "temperature" | "wind" | "precipitation" | "air";

function tempColor(c: number | null): string {
  if (c === null) return "#94a3b8";
  if (c < 10) return "#60a5fa";
  if (c < 20) return "#38bdf8";
  if (c < 28) return "#34d399";
  if (c < 33) return "#f59e0b";
  return "#f87171";
}

function aqiColor(aqi: number | null): string {
  if (aqi === null) return "#94a3b8";
  if (aqi <= 50) return "#34d399";
  if (aqi <= 100) return "#f59e0b";
  if (aqi <= 150) return "#fb923c";
  return "#f87171";
}

export function EarthViewCenter() {
  const locale = useAtmosStore((s) => s.locale);
  const units = useAtmosStore((s) => s.units);
  const currentLocation = useAtmosStore((s) => s.currentLocation);
  const setCurrentLocation = useAtmosStore((s) => s.setCurrentLocation);

  const graphicsSpec = useActiveGraphicsSpec();
  const [contextLost, setContextLost] = useState(false);
  const webglOk = contextLost ? false : graphicsSpec.useWebGL;

  useEffect(() => {
    if (!webglOk) return;
    return getGraphicsController().registerScene("earth-globe");
  }, [webglOk]);
  const [layer, setLayer] = useState<GlobeLayer>("temperature");
  const [showClouds, setShowClouds] = useState(true);
  const [showAtmosphere, setShowAtmosphere] = useState(true);
  const [paused, setPaused] = useState(false);
  const [selectedLoc, setSelectedLoc] = useState<LocationRef>(currentLocation);
  const [focusTarget, setFocusTarget] = useState<LocationRef | null>(currentLocation);
  const [resetSignal, setResetSignal] = useState(0);

  const refCities = APP_CONFIG.globeReferenceCities;
  const cityWeatherQueries = useMultiCityWeather(refCities, 1);
  const cityAqQueries = useMultiCityAirQuality(layer === "air" ? refCities : []);
  const { data: selectedWeather, isFetching: loadingSelected } =
    useWeatherQuery(selectedLoc, 1);

  const markers: GlobeMarkerDatum[] = useMemo(() => {
    return refCities.map((city, i) => {
      const w = cityWeatherQueries[i]?.data;
      const aq = cityAqQueries[i]?.data;
      let valueText = "";
      let color = "#38bdf8";

      if (layer === "temperature") {
        valueText = w ? formatTemp(w.current.temperature, units.temp, { showUnit: false }) : "";
        color = tempColor(w?.current.temperature ?? null);
      } else if (layer === "wind") {
        const wConv = convertWind(w?.current.windSpeed ?? null, units.wind);
        valueText = wConv !== null ? `${Math.round(wConv)}` : "";
        color = (w?.current.windSpeed ?? 0) >= 25 ? "#fb923c" : "#38bdf8";
      } else if (layer === "precipitation") {
        const pConv = convertPrecip(w?.current.precipitation ?? null, units.precip);
        valueText = pConv !== null ? pConv.toFixed(units.precip === "in" ? 2 : 1) : "";
        color = (w?.current.precipitation ?? 0) > 0.1 ? "#60a5fa" : "#64748b";
      } else if (layer === "air") {
        valueText = aq?.current.usAqi != null ? `${Math.round(aq.current.usAqi)}` : "";
        color = aqiColor(aq?.current.usAqi ?? null);
      } else {
        valueText = w ? formatTemp(w.current.temperature, units.temp, { showUnit: false }) : "";
        color = "#38bdf8";
      }

      return {
        location: city,
        label: city.name,
        color,
        valueText,
        selected: selectedLoc.id === city.id,
      };
    });
  }, [refCities, cityWeatherQueries, cityAqQueries, layer, units.temp, units.wind, units.precip, selectedLoc.id]);

  const selectAndFly = (loc: LocationRef) => {
    setSelectedLoc(loc);
    setFocusTarget({ ...loc });
  };

  const handlePickCoord = (lat: number, lon: number) => {
    const picked: LocationRef = {
      id: `globe-${lat.toFixed(2)}-${lon.toFixed(2)}`,
      name: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
      latitude: lat,
      longitude: lon,
      timezone: "UTC",
    };
    setSelectedLoc(picked);
  };

  const layerOptions: Array<{ id: GlobeLayer; label: string }> = [
    { id: "satellite", label: locale === "vi" ? "Địa hình & biên giới" : "Globe view" },
    { id: "atmosphere", label: locale === "vi" ? "Khí quyển" : "Atmosphere" },
    { id: "temperature", label: locale === "vi" ? "Nhiệt độ (điểm)" : "Temperature (pts)" },
    { id: "wind", label: locale === "vi" ? `Gió ${formatWindUnit(units.wind)} (điểm)` : `Wind ${formatWindUnit(units.wind)} (pts)` },
    { id: "precipitation", label: locale === "vi" ? `Mưa ${formatPrecipUnit(units.precip)} (điểm)` : `Rain ${formatPrecipUnit(units.precip)} (pts)` },
    { id: "air", label: locale === "vi" ? "US AQI (điểm)" : "US AQI (pts)" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            {locale === "vi" ? "Trái Đất 3D" : "Interactive 3D Earth"}
          </h1>
          <p className="mt-0.5 text-sm text-ink-2">
            {locale === "vi"
              ? "Đường bờ biển Natural Earth thật, đường ranh giới ngày/đêm theo UTC và dữ liệu điểm từ Open-Meteo."
              : "Real Natural Earth coastlines, live UTC solar terminator, and Open-Meteo station point telemetry."}
          </p>
        </div>
        <LocationSearch
          compact
          onSelect={selectAndFly}
          className="w-full sm:w-72"
          placeholder={locale === "vi" ? "Bay tới thành phố..." : "Fly to city..."}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="relative h-[58svh] min-h-[420px] overflow-hidden rounded-2xl border border-line bg-[#050a14] lg:col-span-9">
          {webglOk === false ? (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center text-ink-2">
              <IconGlobe className="mb-3 h-10 w-10 text-accent" />
              <p className="text-sm font-medium text-ink">
                {locale === "vi"
                  ? "WebGL không khả dụng trên trình duyệt này."
                  : "WebGL is unavailable in this browser."}
              </p>
              <p className="mt-1 max-w-sm text-xs text-ink-muted">
                {locale === "vi"
                  ? "Hãy sử dụng trang Radar & Bản đồ hoặc danh sách thành phố bên cạnh để xem thời tiết toàn cầu."
                  : "Use the Radar & Map view or the city selector panel to browse global weather."}
              </p>
            </div>
          ) : webglOk ? (
            <ErrorBoundary
              fallback={
                <div className="flex h-full items-center justify-center text-sm text-ink-muted">
                  WebGL 3D Globe failed to render.
                </div>
              }
            >
              <DynamicEarthCanvas
                markers={markers}
                showClouds={showClouds || layer === "atmosphere"}
                showAtmosphere={showAtmosphere || layer === "atmosphere"}
                focusTarget={focusTarget}
                resetSignal={resetSignal}
                paused={paused}
                onSelectMarker={selectAndFly}
                onPickCoordinate={handlePickCoord}
                onContextLost={() => setContextLost(true)}
              />
            </ErrorBoundary>
          ) : null}

          {/* Corner controls */}
          <div className="absolute right-3 top-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowClouds((v) => !v)}
              title={locale === "vi" ? "Bật/tắt lớp mây" : "Toggle clouds"}
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-lg border backdrop-blur-sm transition-colors",
                showClouds
                  ? "border-accent/50 bg-accent/20 text-white"
                  : "border-white/20 bg-black/40 text-white/75 hover:bg-black/60"
              )}
            >
              <IconCloud className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              title={paused ? "Resume" : "Pause"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-black/40 text-white/85 backdrop-blur-sm hover:bg-black/60"
            >
              {paused ? <IconPlay className="h-3.5 w-3.5" /> : <IconPause className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAtmosphere(true);
                setResetSignal((n) => n + 1);
              }}
              title={locale === "vi" ? "Đặt lại góc nhìn" : "Reset camera"}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/20 bg-black/40 px-2.5 text-xs text-white/85 backdrop-blur-sm hover:bg-black/60"
            >
              <IconReset className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {locale === "vi" ? "Đặt lại" : "Reset"}
              </span>
            </button>
          </div>
        </div>

        {/* Right Controls & Selected Point Inspector */}
        <div className="flex flex-col gap-4 lg:col-span-3">
          <div className="atmos-panel p-4">
            <p className="mb-2 text-xs font-semibold text-ink">
              {locale === "vi" ? "Chế độ quan sát" : "Observation layer"}
            </p>
            <div className="space-y-1">
              {layerOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLayer(opt.id)}
                  className={cn(
                    "w-full rounded-lg px-3 py-1.5 text-left text-xs transition-colors",
                    layer === opt.id
                      ? "bg-accent-soft font-medium text-accent"
                      : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
              {locale === "vi"
                ? "Các lớp số liệu hiển thị tại 14 trạm tham chiếu toàn cầu từ Open-Meteo (không giả lập bản đồ nhiệt phủ kín)."
                : "Metrics render real Open-Meteo point readouts at 14 global reference cities rather than fake global rasters."}
            </p>
          </div>

          <div className="atmos-panel p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <IconMapPin className="h-3.5 w-3.5 text-accent" />
              <span className="truncate">{selectedLoc.name}</span>
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-ink-muted tabular-nums">
              {formatCoordinates(selectedLoc.latitude, selectedLoc.longitude)}
            </p>

            {loadingSelected && !selectedWeather ? (
              <p className="mt-3 text-xs text-ink-muted">
                {locale === "vi" ? "Đang tải..." : "Loading..."}
              </p>
            ) : selectedWeather ? (
              <div className="mt-3 space-y-2 text-xs tabular-nums">
                <div className="flex items-baseline justify-between">
                  <span className="text-3xl font-semibold text-ink">
                    {formatTemp(selectedWeather.current.temperature, units.temp)}
                  </span>
                  <span className="text-ink-2">
                    {getWmoDescriptor(selectedWeather.current.weatherCode).label[locale]}
                  </span>
                </div>
                <div className="flex justify-between text-ink-2">
                  <span>{locale === "vi" ? "Gió" : "Wind"}</span>
                  <span className="font-mono text-ink">
                    {formatWind(selectedWeather.current.windSpeed, units.wind)}
                  </span>
                </div>
                <div className="flex justify-between text-ink-2">
                  <span>{locale === "vi" ? "Độ ẩm" : "Humidity"}</span>
                  <span className="font-mono text-ink">
                    {selectedWeather.current.humidity ?? "—"}%
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentLocation(selectedLoc)}
                  className="mt-2 w-full rounded-lg border border-accent/40 bg-accent-soft py-2 text-xs font-medium text-accent transition-colors hover:bg-accent/20"
                >
                  {locale === "vi" ? "Chọn làm địa điểm chính" : "Set as active city"}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
