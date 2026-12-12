"use client";

import { create } from "zustand";
import {
  getTimerFontCssValue,
  getUiFontCssValue,
  isLightTheme,
  type CustomThemeColors,
} from "@/domain/themes/presets";
import {
  clearUploadedWallpaper,
  loadUploadedWallpaper,
  saveUploadedWallpaper,
} from "@/infrastructure/storage/dexie-db";
import {
  DEFAULT_USER_SETTINGS,
  loadUserSettings,
  saveUserSettings,
  type UserSettings,
} from "@/infrastructure/storage/settings-storage";

interface SettingsStoreState extends UserSettings {
  hydrated: boolean;
  /** Data URL of user-uploaded wallpaper loaded asynchronously from IndexedDB. */
  uploadedWallpaperDataUrl: string | null;
  hydrate: () => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  updateCustomColors: (patch: Partial<CustomThemeColors>) => void;
  setUploadedWallpaper: (dataUrl: string) => Promise<void>;
  removeWallpaper: () => Promise<void>;
  resetSettings: () => void;
}

const CUSTOM_CSS_VAR_KEYS = [
  "--bg-canvas",
  "--bg-surface",
  "--bg-elevated",
  "--bg-hover",
  "--border-subtle",
  "--border-strong",
  "--text-primary",
  "--text-secondary",
  "--text-muted",
  "--accent",
  "--accent-fg",
  "--timer-idle",
  "--timer-holding",
  "--timer-ready",
  "--timer-warn",
  "--timer-danger",
] as const;

function applyAppearanceToDocument(settings: UserSettings): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = settings.theme;

  const style = root.style;
  style.setProperty("--app-timer-font", getTimerFontCssValue(settings.timerFont));
  style.setProperty("--app-ui-font", getUiFontCssValue(settings.uiFont));
  style.setProperty("--panel-opacity", `${settings.panelOpacity}%`);

  if (settings.theme === "custom") {
    const c = settings.customColors;
    const light = isLightTheme("custom", c);
    style.setProperty("--bg-canvas", c.bgCanvas);
    style.setProperty("--bg-surface", c.bgSurface);
    style.setProperty("--bg-elevated", c.bgElevated);
    style.setProperty(
      "--bg-hover",
      `color-mix(in srgb, ${c.bgElevated} 85%, ${c.textPrimary})`
    );
    style.setProperty("--border-subtle", c.borderSubtle);
    style.setProperty(
      "--border-strong",
      `color-mix(in srgb, ${c.borderSubtle} 65%, ${c.textPrimary})`
    );
    style.setProperty("--text-primary", c.textPrimary);
    style.setProperty("--text-secondary", c.textSecondary);
    style.setProperty(
      "--text-muted",
      `color-mix(in srgb, ${c.textSecondary} 72%, ${c.bgCanvas})`
    );
    style.setProperty("--accent", c.textPrimary);
    style.setProperty("--accent-fg", c.bgCanvas);
    style.setProperty("--timer-idle", c.timerIdle);
    style.setProperty("--timer-holding", c.timerHolding);
    style.setProperty("--timer-ready", c.timerReady);
    style.setProperty("--timer-warn", c.timerWarn);
    style.setProperty("--timer-danger", c.timerDanger);
    style.colorScheme = light ? "light" : "dark";
  } else {
    for (const key of CUSTOM_CSS_VAR_KEYS) {
      style.removeProperty(key);
    }
    style.removeProperty("color-scheme");
  }
}

function extractUserSettings(state: SettingsStoreState): UserSettings {
  return {
    locale: state.locale,
    theme: state.theme,
    customColors: state.customColors,
    timerFont: state.timerFont,
    uiFont: state.uiFont,
    timerFontWeight: state.timerFontWeight,
    bgImageSource: state.bgImageSource,
    bgImageUrl: state.bgImageUrl,
    bgImageOpacity: state.bgImageOpacity,
    bgImageBlur: state.bgImageBlur,
    panelOpacity: state.panelOpacity,
    precision: state.precision,
    inspectionEnabled: state.inspectionEnabled,
    inspectionAudioMode: state.inspectionAudioMode,
    holdDelayMs: state.holdDelayMs,
    mouseStartEnabled: state.mouseStartEnabled,
    hideTimeWhileSolving: state.hideTimeWhileSolving,
    entryMode: state.entryMode,
    showScramblePreview: state.showScramblePreview,
    previewMode: state.previewMode,
    cornerWidget: state.cornerWidget,
    cornerWidgetPosition: state.cornerWidgetPosition,
    cornerWidgetWidthPx: state.cornerWidgetWidthPx,
    cornerWidgetHeightPx: state.cornerWidgetHeightPx,
    sidebarOpen: state.sidebarOpen,
    sidebarSide: state.sidebarSide,
    sidebarWidthPx: state.sidebarWidthPx,
    timerScale: state.timerScale,
    scrambleScale: state.scrambleScale,
    sidebarFontScale: state.sidebarFontScale,
    showInlineAverages: state.showInlineAverages,
    activeEventId: state.activeEventId,
    activeSessionId: state.activeSessionId,
    subXTargetsByEvent: state.subXTargetsByEvent,
  };
}

export const useSettingsStore = create<SettingsStoreState>((set, get) => ({
  ...DEFAULT_USER_SETTINGS,
  hydrated: false,
  uploadedWallpaperDataUrl: null,

  hydrate: () => {
    if (get().hydrated) return;
    const loaded = loadUserSettings();
    applyAppearanceToDocument(loaded);
    set({ ...loaded, hydrated: true });

    if (loaded.bgImageSource === "upload") {
      void loadUploadedWallpaper()
        .then((dataUrl) => {
          if (dataUrl) {
            set({ uploadedWallpaperDataUrl: dataUrl });
          }
        })
        .catch(() => {
          // Ignore IndexedDB error
        });
    }
  },

  updateSettings: (patch) => {
    const current = extractUserSettings(get());
    const next: UserSettings = {
      ...current,
      ...patch,
      activeSessionId:
        patch.activeSessionId !== undefined
          ? patch.activeSessionId
          : current.activeSessionId,
    };

    applyAppearanceToDocument(next);
    saveUserSettings(next);
    set(next);
  },

  updateCustomColors: (patch) => {
    const current = get();
    const nextColors: CustomThemeColors = {
      ...current.customColors,
      ...patch,
    };
    get().updateSettings({
      theme: "custom",
      customColors: nextColors,
    });
  },

  setUploadedWallpaper: async (dataUrl) => {
    await saveUploadedWallpaper(dataUrl);
    set({ uploadedWallpaperDataUrl: dataUrl });
    get().updateSettings({ bgImageSource: "upload" });
  },

  removeWallpaper: async () => {
    await clearUploadedWallpaper().catch(() => undefined);
    set({ uploadedWallpaperDataUrl: null });
    get().updateSettings({ bgImageSource: "none", bgImageUrl: "" });
  },

  resetSettings: () => {
    void clearUploadedWallpaper().catch(() => undefined);
    applyAppearanceToDocument(DEFAULT_USER_SETTINGS);
    saveUserSettings(DEFAULT_USER_SETTINGS);
    set({ ...DEFAULT_USER_SETTINGS, uploadedWallpaperDataUrl: null });
  },
}));
