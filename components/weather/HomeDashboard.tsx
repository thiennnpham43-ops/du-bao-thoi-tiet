"use client";

import * as Popover from "@radix-ui/react-popover";
import {
  IconArrowDown,
  IconArrowUp,
  IconEye,
  IconEyeOff,
  IconLayoutGrid,
  IconReset,
} from "@/components/icons/AtmosIcons";
import { useMemo, useState } from "react";
import { ErrorPanel, NoticeBanner, SkeletonBlock } from "@/components/ui/StateViews";
import { ConditionsStrip } from "@/components/weather/ConditionsStrip";
import { DailyForecastList } from "@/components/weather/DailyForecastList";
import { DailyLivingStrip } from "@/components/weather/DailyLivingStrip";
import { EnvSkySnapshot } from "@/components/weather/EnvSkySnapshot";
import { ForecastVerificationPanel } from "@/components/weather/ForecastVerificationPanel";
import { HeroStage } from "@/components/weather/HeroStage";
import { HourlyTimeline } from "@/components/weather/HourlyTimeline";
import { IntelligenceFeed } from "@/components/weather/IntelligenceFeed";
import { ModelComparisonPanel } from "@/components/weather/ModelComparisonPanel";
import { RainDetailPanel } from "@/components/weather/RainDetailPanel";
import { getMessages } from "@/config/i18n";
import { findCurrentHourIndex } from "@/engines/forecast-engine";
import { useOnlineStatus } from "@/hooks/useEnvironment";
import {
  useAirQualityQuery,
  useMultiModelQuery,
  useWeatherQuery,
} from "@/hooks/useWeatherData";
import { useAtmosStore } from "@/stores/useAtmosStore";
import type { WidgetId } from "@/types/weather";

export function HomeDashboard() {
  const currentLocation = useAtmosStore((s) => s.currentLocation);
  return <HomeDashboardInner key={currentLocation.id} />;
}

function HomeDashboardInner() {
  const locale = useAtmosStore((s) => s.locale);
  const currentLocation = useAtmosStore((s) => s.currentLocation);
  const widgetOrder = useAtmosStore((s) => s.widgetOrder);
  const hiddenWidgets = useAtmosStore((s) => s.hiddenWidgets);
  const moveWidget = useAtmosStore((s) => s.moveWidget);
  const toggleWidgetVisibility = useAtmosStore((s) => s.toggleWidgetVisibility);
  const resetLayout = useAtmosStore((s) => s.resetLayout);

  const online = useOnlineStatus();
  const msg = getMessages(locale);

  const {
    data: weather,
    isLoading,
    isError,
    error,
    refetch,
  } = useWeatherQuery(currentLocation, 16);
  const { data: airQuality } = useAirQualityQuery(currentLocation);
  const { data: multiModel } = useMultiModelQuery(currentLocation, 7);

  const [selectedOffset, setSelectedOffset] = useState(0);

  const upcomingHours = useMemo(() => {
    if (!weather) return [];
    const idx = findCurrentHourIndex(weather.hourly);
    return weather.hourly.slice(idx, idx + 48);
  }, [weather]);

  const activeHour = selectedOffset > 0 ? upcomingHours[selectedOffset] ?? null : null;
  const nextHour = upcomingHours[selectedOffset + 1] ?? null;

  const widgetLabels: Record<WidgetId, string> = {
    conditions: msg.conditions.title,
    hourly: msg.home.hourlyTitle,
    intelligence: msg.home.intelTitle,
    daily: msg.home.dailyTitle,
    environment_sky: msg.home.envSkyTitle,
  };

  if (isLoading && !weather) {
    return (
      <div className="space-y-5">
        <SkeletonBlock className="h-[390px] w-full rounded-2xl" />
        <SkeletonBlock className="h-28 w-full rounded-2xl" />
        <div className="grid gap-5 lg:grid-cols-12">
          <SkeletonBlock className="h-80 lg:col-span-8" />
          <SkeletonBlock className="h-80 lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (isError && !weather) {
    return (
      <ErrorPanel
        title={msg.common.errorTitle}
        message={
          error instanceof Error
            ? error.message
            : "Open-Meteo did not respond. Please retry."
        }
        retryLabel={msg.common.retry}
        onRetry={() => refetch()}
      />
    );
  }

  if (!weather) return null;

  const renderWidget = (id: WidgetId) => {
    if (hiddenWidgets.includes(id)) return null;
    switch (id) {
      case "conditions":
        return (
          <ConditionsStrip
            key={id}
            weather={weather}
            activeHour={activeHour}
            nextHour={nextHour}
          />
        );
      case "hourly":
        return (
          <HourlyTimeline
            key={id}
            hours={upcomingHours}
            selectedIdx={selectedOffset}
            onSelectHour={setSelectedOffset}
          />
        );
      case "intelligence":
        return (
          <IntelligenceFeed
            key={id}
            weather={weather}
            airQuality={airQuality?.current ?? null}
          />
        );
      case "daily":
        return (
          <DailyForecastList
            key={`${id}-${currentLocation.id}`}
            weather={weather}
          />
        );
      case "environment_sky":
        return (
          <EnvSkySnapshot
            key={id}
            weather={weather}
            airQuality={airQuality ?? null}
          />
        );
      default:
        return null;
    }
  };

  // Preserve intentional split grid when paired widgets stay visible in natural order
  const visibleOrder = widgetOrder.filter((id) => !hiddenWidgets.includes(id));

  const renderedBlocks: React.ReactNode[] = [];
  for (let i = 0; i < visibleOrder.length; i++) {
    const id = visibleOrder[i]!;
    const nextId = visibleOrder[i + 1];

    if (id === "hourly" && nextId === "intelligence") {
      renderedBlocks.push(
        <div key="pair-hourly-intel" className="grid gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">{renderWidget("hourly")}</div>
          <div className="min-w-0 lg:col-span-4">{renderWidget("intelligence")}</div>
        </div>
      );
      i += 1;
      continue;
    }
    if (id === "daily" && nextId === "environment_sky") {
      renderedBlocks.push(
        <div key="pair-daily-env" className="grid gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7">{renderWidget("daily")}</div>
          <div className="min-w-0 lg:col-span-5">{renderWidget("environment_sky")}</div>
        </div>
      );
      i += 1;
      continue;
    }
    renderedBlocks.push(<div key={id}>{renderWidget(id)}</div>);
  }

  return (
    <div className="space-y-5">
      {!online ? <NoticeBanner kind="offline" text={msg.common.offlineBanner} /> : null}
      {weather.source.cacheStatus === "stale" ? (
        <NoticeBanner kind="stale" text={msg.common.staleNotice} />
      ) : null}

      <HeroStage
        weather={weather}
        multiModel={multiModel ?? null}
        previewHour={activeHour}
        onClearPreview={() => setSelectedOffset(0)}
      />

      <RainDetailPanel key={`rain-${currentLocation.id}`} weather={weather} />

      <DailyLivingStrip
        weather={weather}
        airQuality={airQuality?.current ?? null}
      />

      <ModelComparisonPanel location={currentLocation} />

      <ForecastVerificationPanel
        location={currentLocation}
        comparison={multiModel ?? null}
      />

      {/* Personalize toolbar */}
      <div className="flex items-center justify-end">
        <Popover.Root>
          <Popover.Trigger asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
            >
              <IconLayoutGrid className="h-3.5 w-3.5" />
              <span>{msg.home.personalize}</span>
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={8}
              className="z-50 w-72 rounded-xl border border-line-strong bg-elevated p-3 shadow-2xl"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">
                  {msg.home.personalize}
                </span>
                <button
                  type="button"
                  onClick={resetLayout}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                >
                  <IconReset className="h-3 w-3" />
                  {msg.home.resetLayout}
                </button>
              </div>
              <div className="space-y-1.5">
                {widgetOrder.map((id, idx) => {
                  const isHidden = hiddenWidgets.includes(id);
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface-2/50 px-2.5 py-1.5 text-xs"
                    >
                      <span className={isHidden ? "text-ink-muted line-through" : "text-ink"}>
                        {widgetLabels[id]}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveWidget(id, "up")}
                          aria-label={`${msg.home.moveUp} ${widgetLabels[id]}`}
                          className="rounded p-1 text-ink-muted hover:text-ink disabled:opacity-30"
                        >
                          <IconArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === widgetOrder.length - 1}
                          onClick={() => moveWidget(id, "down")}
                          aria-label={`${msg.home.moveDown} ${widgetLabels[id]}`}
                          className="rounded p-1 text-ink-muted hover:text-ink disabled:opacity-30"
                        >
                          <IconArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleWidgetVisibility(id)}
                          aria-label={
                            isHidden
                              ? `${msg.home.showWidget} ${widgetLabels[id]}`
                              : `${msg.home.hideWidget} ${widgetLabels[id]}`
                          }
                          className="rounded p-1 text-ink-muted hover:text-accent"
                        >
                          {isHidden ? (
                            <IconEyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <IconEye className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>

      {renderedBlocks}
    </div>
  );
}
