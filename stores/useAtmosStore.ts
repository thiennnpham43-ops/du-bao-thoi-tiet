"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { APP_CONFIG } from "@/config/app";
import type { GlassDropsMode } from "@/engines/weather-scene/glassDrops";
import type {
  AlertThresholds,
  AnimationMode,
  GraphicsQuality,
  Locale,
  LocationRef,
  ThemePreference,
  UnitSettings,
  WidgetId,
} from "@/types/weather";

export type AtmosState = {
  // Localization & theme
  locale: Locale;
  theme: ThemePreference;
  dynamicWeatherTheme: boolean;

  // Units
  units: UnitSettings;

  // Graphics & motion
  animationMode: AnimationMode;
  graphicsQuality: GraphicsQuality;
  lightningEnabled: boolean;
  scenePaused: boolean;
  glassDropsMode: GlassDropsMode;
  preferModelMedian: boolean;
  browserAlertsEnabled: boolean;

  // Locations
  currentLocation: LocationRef;
  defaultLocationId: string;
  savedLocations: LocationRef[];
  compareLocations: LocationRef[];

  // Thresholds
  thresholds: AlertThresholds;

  // Dashboard personalization
  widgetOrder: WidgetId[];
  hiddenWidgets: WidgetId[];
  sidebarCollapsed: boolean;

  // Insight state
  readInsightIds: string[];
  dismissedInsightIds: string[];

  // Actions
  setLocale: (locale: Locale) => void;
  setTheme: (theme: ThemePreference) => void;
  setDynamicWeatherTheme: (enabled: boolean) => void;
  updateUnits: (patch: Partial<UnitSettings>) => void;
  setAnimationMode: (mode: AnimationMode) => void;
  setGraphicsQuality: (q: GraphicsQuality) => void;
  setLightningEnabled: (enabled: boolean) => void;
  setScenePaused: (paused: boolean) => void;
  setGlassDropsMode: (mode: GlassDropsMode) => void;
  setPreferModelMedian: (enabled: boolean) => void;
  setBrowserAlertsEnabled: (enabled: boolean) => void;
  setCurrentLocation: (loc: LocationRef) => void;
  setDefaultLocation: (loc: LocationRef) => void;
  toggleSavedLocation: (loc: LocationRef) => void;
  removeSavedLocation: (id: string) => void;
  addCompareLocation: (loc: LocationRef) => void;
  removeCompareLocation: (id: string) => void;
  updateThresholds: (patch: Partial<AlertThresholds>) => void;
  moveWidget: (id: WidgetId, direction: "up" | "down") => void;
  toggleWidgetVisibility: (id: WidgetId) => void;
  resetLayout: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  markInsightRead: (id: string) => void;
  markAllInsightsRead: (ids: string[]) => void;
  dismissInsight: (id: string) => void;
  resetAllSettings: () => void;
};

const INITIAL_SAVED: LocationRef[] = APP_CONFIG.presetCities.slice(0, 4);
const INITIAL_COMPARE: LocationRef[] = APP_CONFIG.presetCities.slice(0, 3);

export const useAtmosStore = create<AtmosState>()(
  persist(
    (set) => ({
      locale: "vi",
      theme: "dark",
      dynamicWeatherTheme: true,
      units: {
        temp: "c",
        wind: "kmh",
        precip: "mm",
        pressure: "hpa",
        visibility: "km",
      },
      animationMode: "full",
      graphicsQuality: "auto",
      lightningEnabled: true,
      scenePaused: false,
      glassDropsMode: "auto",
      preferModelMedian: true,
      browserAlertsEnabled: false,
      currentLocation: APP_CONFIG.defaultLocation,
      defaultLocationId: APP_CONFIG.defaultLocation.id,
      savedLocations: INITIAL_SAVED,
      compareLocations: INITIAL_COMPARE,
      thresholds: APP_CONFIG.defaultThresholds,
      widgetOrder: [...APP_CONFIG.defaultWidgetOrder],
      hiddenWidgets: [],
      sidebarCollapsed: false,
      readInsightIds: [],
      dismissedInsightIds: [],

      setLocale: (locale) => set({ locale }),
      setTheme: (theme) => set({ theme }),
      setDynamicWeatherTheme: (dynamicWeatherTheme) => set({ dynamicWeatherTheme }),
      updateUnits: (patch) =>
        set((s) => ({ units: { ...s.units, ...patch } })),
      setAnimationMode: (animationMode) => set({ animationMode }),
      setGraphicsQuality: (graphicsQuality) => set({ graphicsQuality }),
      setLightningEnabled: (lightningEnabled) => set({ lightningEnabled }),
      setScenePaused: (scenePaused) => set({ scenePaused }),
      setGlassDropsMode: (glassDropsMode) => set({ glassDropsMode }),
      setPreferModelMedian: (preferModelMedian) => set({ preferModelMedian }),
      setBrowserAlertsEnabled: (browserAlertsEnabled) => set({ browserAlertsEnabled }),
      setCurrentLocation: (currentLocation) => set({ currentLocation }),
      setDefaultLocation: (loc) =>
        set((s) => {
          const exists = s.savedLocations.some((l) => l.id === loc.id);
          return {
            defaultLocationId: loc.id,
            currentLocation: loc,
            savedLocations: exists
              ? s.savedLocations
              : [loc, ...s.savedLocations].slice(0, APP_CONFIG.limits.maxSavedLocations),
          };
        }),
      toggleSavedLocation: (loc) =>
        set((s) => {
          const exists = s.savedLocations.some((l) => l.id === loc.id);
          if (exists) {
            return {
              savedLocations: s.savedLocations.filter((l) => l.id !== loc.id),
            };
          }
          return {
            savedLocations: [loc, ...s.savedLocations].slice(
              0,
              APP_CONFIG.limits.maxSavedLocations
            ),
          };
        }),
      removeSavedLocation: (id) =>
        set((s) => ({
          savedLocations: s.savedLocations.filter((l) => l.id !== id),
        })),
      addCompareLocation: (loc) =>
        set((s) => {
          if (s.compareLocations.some((l) => l.id === loc.id)) return s;
          if (s.compareLocations.length >= APP_CONFIG.limits.maxCompareCities) {
            return s;
          }
          return { compareLocations: [...s.compareLocations, loc] };
        }),
      removeCompareLocation: (id) =>
        set((s) => ({
          compareLocations: s.compareLocations.filter((l) => l.id !== id),
        })),
      updateThresholds: (patch) =>
        set((s) => ({ thresholds: { ...s.thresholds, ...patch } })),
      moveWidget: (id, direction) =>
        set((s) => {
          const order = [...s.widgetOrder];
          const idx = order.indexOf(id);
          if (idx === -1) return s;
          const swapIdx = direction === "up" ? idx - 1 : idx + 1;
          if (swapIdx < 0 || swapIdx >= order.length) return s;
          const a = order[idx];
          const b = order[swapIdx];
          if (a === undefined || b === undefined) return s;
          order[idx] = b;
          order[swapIdx] = a;
          return { widgetOrder: order };
        }),
      toggleWidgetVisibility: (id) =>
        set((s) => {
          const hidden = s.hiddenWidgets.includes(id)
            ? s.hiddenWidgets.filter((w) => w !== id)
            : [...s.hiddenWidgets, id];
          return { hiddenWidgets: hidden };
        }),
      resetLayout: () =>
        set({
          widgetOrder: [...APP_CONFIG.defaultWidgetOrder],
          hiddenWidgets: [],
        }),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      markInsightRead: (id) =>
        set((s) => ({
          readInsightIds: s.readInsightIds.includes(id)
            ? s.readInsightIds
            : [...s.readInsightIds, id],
        })),
      markAllInsightsRead: (ids) =>
        set((s) => ({
          readInsightIds: Array.from(new Set([...s.readInsightIds, ...ids])),
        })),
      dismissInsight: (id) =>
        set((s) => ({
          dismissedInsightIds: s.dismissedInsightIds.includes(id)
            ? s.dismissedInsightIds
            : [...s.dismissedInsightIds, id],
        })),
      resetAllSettings: () =>
        set({
          locale: "vi",
          theme: "dark",
          dynamicWeatherTheme: true,
          units: {
            temp: "c",
            wind: "kmh",
            precip: "mm",
            pressure: "hpa",
            visibility: "km",
          },
          animationMode: "full",
          graphicsQuality: "auto",
          lightningEnabled: true,
          scenePaused: false,
          thresholds: APP_CONFIG.defaultThresholds,
          widgetOrder: [...APP_CONFIG.defaultWidgetOrder],
          hiddenWidgets: [],
          dismissedInsightIds: [],
          readInsightIds: [],
        }),
    }),
    {
      name: "atmos-preferences-v2",
      version: 3,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted: unknown, version: number) => {
        if (!persisted || typeof persisted !== "object") return persisted as AtmosState;
        const st = persisted as Partial<AtmosState>;
        if (version < 3) {
          const saved = Array.isArray(st.savedLocations) ? st.savedLocations : INITIAL_SAVED;
          const hasMauA = saved.some((l) => l.id === APP_CONFIG.defaultLocation.id);
          return {
            ...st,
            savedLocations: hasMauA ? saved : [APP_CONFIG.defaultLocation, ...saved],
          } as AtmosState;
        }
        return st as AtmosState;
      },
      partialize: (state) => ({
        locale: state.locale,
        theme: state.theme,
        dynamicWeatherTheme: state.dynamicWeatherTheme,
        units: state.units,
        animationMode: state.animationMode,
        graphicsQuality: state.graphicsQuality,
        lightningEnabled: state.lightningEnabled,
        glassDropsMode: state.glassDropsMode,
        preferModelMedian: state.preferModelMedian,
        browserAlertsEnabled: state.browserAlertsEnabled,
        currentLocation: state.currentLocation,
        defaultLocationId: state.defaultLocationId,
        savedLocations: state.savedLocations,
        compareLocations: state.compareLocations,
        thresholds: state.thresholds,
        widgetOrder: state.widgetOrder,
        hiddenWidgets: state.hiddenWidgets,
        sidebarCollapsed: state.sidebarCollapsed,
        readInsightIds: state.readInsightIds,
        dismissedInsightIds: state.dismissedInsightIds,
      }),
    }
  )
);
