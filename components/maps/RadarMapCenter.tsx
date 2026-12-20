"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import {
  AttributionControl,
  Map as MapLibreMap,
  Marker as MapLibreMarker,
  NavigationControl,
  setWorkerUrl,
  type MapMouseEvent,
} from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  IconChevronLeft,
  IconChevronRight,
  IconLayers,
  IconLocate,
  IconMapPin,
  IconPause,
  IconPlay,
  IconRadar,
} from "@/components/icons/AtmosIcons";
import { LocationSearch } from "@/components/layout/LocationSearch";
import { ErrorPanel } from "@/components/ui/StateViews";
import { APP_CONFIG } from "@/config/app";
import { getWmoDescriptor } from "@/config/wmo";
import { formatTemp, formatWind } from "@/lib/formatters/weather";
import { formatCoordinates, formatTimeInTimezone } from "@/lib/time/timezone";
import {
  useMultiCityWeather,
  useRadarQuery,
  useWeatherQuery,
} from "@/hooks/useWeatherData";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type { LocationRef } from "@/types/weather";
import { cn } from "@/lib/utils";

type RadarLayerMode = "radar" | "none";

const CARTO_DARK = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const CARTO_LIGHT = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";

export function RadarMapCenter() {
  const locale = useAtmosStore((s) => s.locale);
  const theme = useAtmosStore((s) => s.theme);
  const units = useAtmosStore((s) => s.units);
  const currentLocation = useAtmosStore((s) => s.currentLocation);
  const setCurrentLocation = useAtmosStore((s) => s.setCurrentLocation);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<MapLibreMarker | null>(null);
  const valleyMarkersRef = useRef<MapLibreMarker[]>([]);
  const [mapReady, setMapReady] = useState(false);

  const [layerMode, setLayerMode] = useState<RadarLayerMode>("radar");
  const [showValleyPoints, setShowValleyPoints] = useState(true);
  const [frameIdx, setFrameIdx] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState<number>(700);
  const [opacity, setOpacity] = useState<number>(0.72);
  const [inspectedLoc, setInspectedLoc] = useState<LocationRef>(currentLocation);

  const {
    data: manifest,
    isError: radarError,
    isLoading: radarLoading,
    refetch: refetchRadar,
  } = useRadarQuery();
  const { data: inspectedWeather, isFetching: inspecting } = useWeatherQuery(inspectedLoc, 1);
  const valleyStations = APP_CONFIG.regionalValleyStations;
  const valleyQueries = useMultiCityWeather(showValleyPoints ? valleyStations : [], 1);

  // Strict Jan-2026 RainViewer contract: observed past frames ONLY (no nowcast, no discontinued IR)
  const frames = useMemo(() => {
    if (!manifest || layerMode !== "radar") return [];
    return manifest.past;
  }, [manifest, layerMode]);

  const safeFrameIdx =
    frames.length === 0
      ? 0
      : frameIdx === null
      ? frames.length - 1
      : Math.max(0, Math.min(frameIdx, frames.length - 1));

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const t = setInterval(() => {
      setFrameIdx((idx) => {
        const cur = idx === null ? frames.length - 1 : idx;
        return (cur + 1) % frames.length;
      });
    }, speedMs);
    return () => clearInterval(t);
  }, [playing, frames.length, speedMs]);

  const resolvedStyle = theme === "light" ? CARTO_LIGHT : CARTO_DARK;

  useEffect(() => {
    if (!mapContainerRef.current) return;
    setWorkerUrl("/maplibre-worker.js");
    const map = new MapLibreMap({
      container: mapContainerRef.current,
      style: resolvedStyle,
      center: [currentLocation.longitude, currentLocation.latitude],
      zoom: currentLocation.id === "mau-a-yb" ? 8.2 : 6.5,
      attributionControl: false,
    });

    map.addControl(new NavigationControl({ showCompass: true }), "top-right");
    map.addControl(new AttributionControl({ compact: true }), "top-right");

    const marker = new MapLibreMarker({ color: "#38bdf8" })
      .setLngLat([currentLocation.longitude, currentLocation.latitude])
      .addTo(map);

    map.on("load", () => {
      setMapReady(true);
    });

    map.on("click", (e: MapMouseEvent) => {
      const { lng, lat } = e.lngLat;
      marker.setLngLat([lng, lat]);
      setInspectedLoc({
        id: `map-${lat.toFixed(3)}-${lng.toFixed(3)}`,
        name: `${lat.toFixed(2)}°, ${lng.toFixed(2)}°`,
        latitude: lat,
        longitude: lng,
        timezone: "UTC",
      });
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      setMapReady(false);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedStyle]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    setInspectedLoc(currentLocation);
    markerRef.current?.setLngLat([currentLocation.longitude, currentLocation.latitude]);
    map.flyTo({
      center: [currentLocation.longitude, currentLocation.latitude],
      zoom: currentLocation.id === "mau-a-yb" ? 8.2 : 7.5,
      duration: 900,
    });
  }, [currentLocation, mapReady]);

  const flyToLocation = (loc: LocationRef) => {
    setInspectedLoc(loc);
    setCurrentLocation(loc);
    markerRef.current?.setLngLat([loc.longitude, loc.latitude]);
    mapRef.current?.flyTo({
      center: [loc.longitude, loc.latitude],
      zoom: loc.id === "mau-a-yb" ? 8.2 : 7.5,
      duration: 1100,
    });
  };

  useEffect(() => {
    const map = mapRef.current;
    valleyMarkersRef.current.forEach((m) => m.remove());
    valleyMarkersRef.current = [];
    if (!map || !mapReady || !showValleyPoints) return;

    const created: MapLibreMarker[] = [];
    valleyStations.forEach((st, idx) => {
      const w = valleyQueries[idx]?.data;
      const el = document.createElement("button");
      el.type = "button";
      const isMauA = st.id === "mau-a-yb";
      el.style.cssText = [
        "display:flex",
        "align-items:center",
        "gap:4px",
        "padding:3px 7px",
        "border-radius:8px",
        `border:1px solid ${isMauA ? "#38bdf8" : "rgba(148,179,214,0.35)"}`,
        `background:${isMauA ? "rgba(13,28,48,0.94)" : "rgba(9,16,28,0.88)"}`,
        "color:#eef4fb",
        "font-family:ui-monospace,monospace",
        "font-size:10px",
        "font-weight:600",
        "cursor:pointer",
        "white-space:nowrap",
        "box-shadow:0 4px 12px rgba(0,0,0,0.35)",
      ].join(";");
      const tempText = w
        ? formatTemp(w.current.temperature, units.temp, { showUnit: false })
        : "…";
      const rainFlag = (w?.current.precipitation ?? 0) > 0.1 ? " · mưa" : "";
      el.textContent = `${st.name} ${tempText}${rainFlag}`;
      el.onclick = (ev) => {
        ev.stopPropagation();
        setInspectedLoc(st);
        markerRef.current?.setLngLat([st.longitude, st.latitude]);
      };
      const mk = new MapLibreMarker({ element: el, anchor: "bottom" })
        .setLngLat([st.longitude, st.latitude])
        .addTo(map);
      created.push(mk);
    });
    valleyMarkersRef.current = created;

    return () => {
      created.forEach((m) => m.remove());
      valleyMarkersRef.current = [];
    };
  }, [mapReady, showValleyPoints, valleyStations, valleyQueries, units.temp]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const LAYER_ID = "rainviewer-overlay-layer";
    const SOURCE_ID = "rainviewer-overlay-source";

    if (map.getLayer(LAYER_ID)) map.removeLayer(LAYER_ID);
    if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID);

    const frame = frames[safeFrameIdx];
    if (!manifest || !frame || layerMode === "none") return;

    const tileUrl = `${manifest.host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`;

    map.addSource(SOURCE_ID, {
      type: "raster",
      tiles: [tileUrl],
      tileSize: 256,
      attribution: manifest.source.attribution,
      maxzoom: 7,
    });

    map.addLayer({
      id: LAYER_ID,
      type: "raster",
      source: SOURCE_ID,
      paint: {
        "raster-opacity": opacity,
        "raster-fade-duration": 0,
      },
    });
  }, [mapReady, manifest, frames, safeFrameIdx, layerMode, opacity]);

  const activeFrame = frames[safeFrameIdx];
  const frameTimeLabel = activeFrame
    ? formatTimeInTimezone(
        activeFrame.time * 1000,
        inspectedWeather?.location.timezone ?? currentLocation.timezone,
        locale,
        {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        }
      )
    : "—";

  const framesUnavailable = !radarLoading && !radarError && manifest && manifest.past.length === 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            {locale === "vi" ? "Radar & bản đồ thời tiết" : "Weather radar & map"}
          </h1>
          <p className="mt-0.5 text-sm text-ink-2">
            {locale === "vi"
              ? "Bản đồ MapLibre kết hợp khung radar mưa đã ghi nhận (past frames) từ RainViewer — không giả lập nowcast hay vệ tinh đã ngừng cung cấp."
              : "MapLibre basemap with observed past precipitation radar frames from RainViewer (no fabricated nowcast or discontinued IR frames)."}
          </p>
        </div>
        <LocationSearch
          compact
          onSelect={flyToLocation}
          className="w-full sm:w-72"
          placeholder={locale === "vi" ? "Bay tới thành phố..." : "Fly to city..."}
        />
      </div>

      {radarError ? (
        <ErrorPanel
          title={locale === "vi" ? "Chưa tải được dữ liệu radar" : "Radar manifest unavailable"}
          message={
            locale === "vi"
              ? "Không thể kết nối RainViewer lúc này. Bản đồ nền và tra cứu điểm vẫn hoạt động."
              : "Could not reach RainViewer. Base map and point weather lookup remain active."
          }
          retryLabel={locale === "vi" ? "Thử lại" : "Retry"}
          onRetry={() => refetchRadar()}
        />
      ) : null}

      {framesUnavailable ? (
        <div className="rounded-xl border border-warn/35 bg-warn/10 px-4 py-3 text-xs text-ink">
          {locale === "vi"
            ? "Nguồn RainViewer hiện không trả về khung ảnh radar nào (0 frames). Bản đồ nền vẫn hoạt động bình thường."
            : "RainViewer currently returned 0 observed radar frames. The interactive basemap remains available."}
        </div>
      ) : null}

      <div className="relative h-[58svh] min-h-[420px] w-full overflow-hidden rounded-2xl border border-line bg-surface">
        <div ref={mapContainerRef} className="h-full w-full" />

        {/* Left Layer Selector & Point Weather Inspector */}
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex w-68 max-w-[calc(100%-60px)] flex-col gap-2.5">
          <div className="pointer-events-auto rounded-xl border border-line-strong bg-surface/92 p-3 backdrop-blur-md">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink">
              <IconLayers className="h-3.5 w-3.5 text-accent" />
              <span>{locale === "vi" ? "Lớp dữ liệu" : "Layers"}</span>
            </div>
            <div className="space-y-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setLayerMode("radar");
                  setFrameIdx(null);
                }}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition-colors",
                  layerMode === "radar"
                    ? "bg-accent-soft font-medium text-accent"
                    : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                )}
              >
                <span className="inline-flex items-center gap-1.5">
                  <IconRadar className="h-3.5 w-3.5" />
                  {locale === "vi" ? "Radar mưa (đã ghi nhận)" : "Observed rain radar"}
                </span>
                <span className="font-mono text-[10px]">
                  {manifest ? `${manifest.past.length} khung` : "…"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLayerMode("none");
                  setPlaying(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition-colors",
                  layerMode === "none"
                    ? "bg-accent-soft font-medium text-accent"
                    : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                )}
              >
                <span>{locale === "vi" ? "Chỉ bản đồ nền" : "Base map only"}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowValleyPoints((v) => !v)}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition-colors",
                  showValleyPoints
                    ? "bg-accent-soft font-medium text-accent"
                    : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                )}
              >
                <span>{locale === "vi" ? "Điểm lân cận (YB/LC)" : "Regional stations"}</span>
                <span className="font-mono text-[10px]">
                  {showValleyPoints ? "ON" : "OFF"}
                </span>
              </button>
            </div>

            <div className="mt-3 border-t border-line pt-2.5">
              <div className="flex items-center justify-between text-[11px] text-ink-muted">
                <span>{locale === "vi" ? "Độ mờ lớp" : "Opacity"}</span>
                <span className="font-mono tabular-nums">{Math.round(opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="mt-1 w-full accent-[var(--atmos-accent)]"
                aria-label={locale === "vi" ? "Độ mờ lớp radar" : "Radar layer opacity"}
              />
            </div>

            <p className="mt-2.5 text-[10px] leading-relaxed text-ink-muted">
              {locale === "vi"
                ? "Lưu ý: Radar công khai chỉ là lớp ảnh trực quan (past frames) — không dùng để khẳng định mưa tại một điểm tọa độ đơn lẻ. Nowcast và vệ tinh IR đã ngừng từ 01/2026."
                : "Note: Public radar tiles are visual observed overlays only — not point rain verification. Nowcast and IR satellite were discontinued Jan 2026."}
            </p>
          </div>

          <div className="pointer-events-auto rounded-xl border border-line-strong bg-surface/92 p-3 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-xs font-semibold text-ink">
                <IconMapPin className="h-3.5 w-3.5 shrink-0 text-accent" />
                <span className="truncate">{inspectedLoc.name}</span>
              </span>
              <button
                type="button"
                onClick={() => flyToLocation(currentLocation)}
                title={locale === "vi" ? "Về vị trí đang xem" : "Center on active city"}
                className="rounded p-1 text-ink-muted hover:text-accent"
              >
                <IconLocate className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-0.5 font-mono text-[10px] text-ink-muted tabular-nums">
              {formatCoordinates(inspectedLoc.latitude, inspectedLoc.longitude)}
            </p>
            {inspecting && !inspectedWeather ? (
              <p className="mt-2 text-xs text-ink-muted">
                {locale === "vi" ? "Đang tải..." : "Loading..."}
              </p>
            ) : inspectedWeather ? (
              <div className="mt-2 flex items-baseline justify-between gap-2 text-xs tabular-nums">
                <span className="text-lg font-semibold text-ink">
                  {formatTemp(inspectedWeather.current.temperature, units.temp)}
                </span>
                <span className="truncate text-ink-2">
                  {getWmoDescriptor(inspectedWeather.current.weatherCode).label[locale]} ·{" "}
                  {formatWind(inspectedWeather.current.windSpeed, units.wind, 0)}
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {layerMode !== "none" && frames.length > 0 ? (
          <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-line-strong bg-surface/92 px-3.5 py-2.5 backdrop-blur-md">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setFrameIdx((safeFrameIdx - 1 + frames.length) % frames.length)
                }
                aria-label="Previous radar frame"
                className="rounded-lg p-1.5 text-ink-2 hover:bg-surface-2 hover:text-ink"
              >
                <IconChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? "Pause radar playback" : "Play radar playback"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-[#070d17] transition-opacity hover:opacity-90"
              >
                {playing ? (
                  <IconPause className="h-3.5 w-3.5" />
                ) : (
                  <IconPlay className="h-3.5 w-3.5 translate-x-[0.5px]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setFrameIdx((safeFrameIdx + 1) % frames.length)}
                aria-label="Next radar frame"
                className="rounded-lg p-1.5 text-ink-2 hover:bg-surface-2 hover:text-ink"
              >
                <IconChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex min-w-[140px] flex-1 items-center gap-3">
              <input
                type="range"
                min={0}
                max={Math.max(0, frames.length - 1)}
                value={safeFrameIdx}
                onChange={(e) => setFrameIdx(Number(e.target.value))}
                className="flex-1 accent-[var(--atmos-accent)]"
                aria-label="Radar timeline scrubber"
              />
              <span className="shrink-0 font-mono text-xs font-medium text-ink tabular-nums">
                {frameTimeLabel}
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-line bg-surface-2/60 p-0.5 text-[11px]">
              {[
                { ms: 1000, label: "0.5×" },
                { ms: 650, label: "1×" },
                { ms: 380, label: "2×" },
              ].map((sp) => (
                <button
                  key={sp.ms}
                  type="button"
                  onClick={() => setSpeedMs(sp.ms)}
                  className={cn(
                    "rounded-md px-2 py-1 font-mono transition-colors",
                    speedMs === sp.ms
                      ? "bg-accent-soft text-accent"
                      : "text-ink-muted hover:text-ink"
                  )}
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs text-ink-muted">
        <span>
          {manifest?.source.attribution ?? "RainViewer"} ·{" "}
          {locale === "vi"
            ? manifest?.source.usageNotice ??
              "Mục đích cá nhân/học thuật (không SLA) · Độ phủ tại vùng núi miền Bắc có thể hạn chế."
            : "Public free RainViewer API (personal/educational, no SLA) · Northern mountain radar coverage may be limited."}{" "}
          · Basemap: CARTO.
        </span>
        <span className="font-mono text-[11px] tabular-nums">
          {locale === "vi" ? "Nhấp bản đồ để đo tọa độ" : "Click map to inspect point"}
        </span>
      </div>
    </div>
  );
}
