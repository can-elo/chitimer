import {
  DEFAULT_EVENT_ID,
  isWcaEventId,
  type WcaEventId,
} from "@/domain/events/wca-events";
import type { DisplayPrecision } from "@/domain/solves/types";
import {
  DEFAULT_CUSTOM_COLORS,
  isThemePresetId,
  TIMER_FONT_OPTIONS,
  UI_FONT_OPTIONS,
  type CornerWidgetPosition,
  type CustomThemeColors,
  type SidebarSide,
  type ThemePresetId,
  type TimerFontId,
  type TimerFontWeight,
  type UiFontId,
} from "@/domain/themes/presets";

export type Locale = "en" | "es";
export type ThemeMode = ThemePresetId;
export type InspectionAudioMode = "off" | "beeps" | "voice" | "both";
export type PreviewMode = "2D" | "3D";
export type CornerWidgetMode = "scramble" | "trend";
export type HoldDelayOption = 0 | 300 | 550;
export type EntryMode = "timer" | "manual";
export type BgImageSource = "none" | "url" | "upload";

export interface UserSettings {
  locale: Locale;
  theme: ThemeMode;
  customColors: CustomThemeColors;
  timerFont: TimerFontId;
  uiFont: UiFontId;
  timerFontWeight: TimerFontWeight;
  bgImageSource: BgImageSource;
  bgImageUrl: string;
  bgImageOpacity: number; // 0..100
  bgImageBlur: number; // 0..20 px
  panelOpacity: number; // 25..100
  precision: DisplayPrecision;
  inspectionEnabled: boolean;
  inspectionAudioMode: InspectionAudioMode;
  holdDelayMs: HoldDelayOption;
  mouseStartEnabled: boolean;
  hideTimeWhileSolving: boolean;
  entryMode: EntryMode;
  showScramblePreview: boolean;
  previewMode: PreviewMode;
  cornerWidget: CornerWidgetMode;
  cornerWidgetPosition: CornerWidgetPosition;
  cornerWidgetWidthPx: number;
  cornerWidgetHeightPx: number;
  sidebarOpen: boolean;
  sidebarSide: SidebarSide;
  sidebarWidthPx: number;
  /** Percentage scales 0..200 (100 = default). */
  timerScale: number;
  scrambleScale: number;
  sidebarFontScale: number;
  showInlineAverages: boolean;
  activeEventId: WcaEventId;
  activeSessionId: string | null;
  subXTargetsByEvent: Partial<Record<WcaEventId, number[]>>;
}

export const SETTINGS_STORAGE_KEY = "chitimer.settings.v1";

export const DEFAULT_USER_SETTINGS: UserSettings = {
  locale: "en",
  theme: "dark",
  customColors: { ...DEFAULT_CUSTOM_COLORS },
  timerFont: "jetbrains-mono",
  uiFont: "inter",
  timerFontWeight: 500,
  bgImageSource: "none",
  bgImageUrl: "",
  bgImageOpacity: 35,
  bgImageBlur: 0,
  panelOpacity: 95,
  precision: 2,
  inspectionEnabled: false,
  inspectionAudioMode: "beeps",
  holdDelayMs: 300,
  mouseStartEnabled: false,
  hideTimeWhileSolving: false,
  entryMode: "timer",
  showScramblePreview: true,
  previewMode: "2D",
  cornerWidget: "scramble",
  cornerWidgetPosition: "bottom-right",
  cornerWidgetWidthPx: 244,
  cornerWidgetHeightPx: 196,
  sidebarOpen: true,
  sidebarSide: "left",
  sidebarWidthPx: 256,
  timerScale: 100,
  scrambleScale: 100,
  sidebarFontScale: 100,
  showInlineAverages: true,
  activeEventId: DEFAULT_EVENT_ID,
  activeSessionId: null,
  subXTargetsByEvent: {},
};

function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function isHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}

function sanitizeCustomColors(raw: unknown): CustomThemeColors {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_CUSTOM_COLORS };
  const obj = raw as Record<string, unknown>;
  return {
    bgCanvas: isHexColor(obj.bgCanvas) ? obj.bgCanvas : DEFAULT_CUSTOM_COLORS.bgCanvas,
    bgSurface: isHexColor(obj.bgSurface) ? obj.bgSurface : DEFAULT_CUSTOM_COLORS.bgSurface,
    bgElevated: isHexColor(obj.bgElevated) ? obj.bgElevated : DEFAULT_CUSTOM_COLORS.bgElevated,
    borderSubtle: isHexColor(obj.borderSubtle) ? obj.borderSubtle : DEFAULT_CUSTOM_COLORS.borderSubtle,
    textPrimary: isHexColor(obj.textPrimary) ? obj.textPrimary : DEFAULT_CUSTOM_COLORS.textPrimary,
    textSecondary: isHexColor(obj.textSecondary) ? obj.textSecondary : DEFAULT_CUSTOM_COLORS.textSecondary,
    timerIdle: isHexColor(obj.timerIdle) ? obj.timerIdle : DEFAULT_CUSTOM_COLORS.timerIdle,
    timerHolding: isHexColor(obj.timerHolding) ? obj.timerHolding : DEFAULT_CUSTOM_COLORS.timerHolding,
    timerReady: isHexColor(obj.timerReady) ? obj.timerReady : DEFAULT_CUSTOM_COLORS.timerReady,
    timerWarn: isHexColor(obj.timerWarn) ? obj.timerWarn : DEFAULT_CUSTOM_COLORS.timerWarn,
    timerDanger: isHexColor(obj.timerDanger) ? obj.timerDanger : DEFAULT_CUSTOM_COLORS.timerDanger,
  };
}

function detectBrowserLocale(): Locale {
  if (typeof navigator === "undefined") return "en";
  const lang = navigator.language?.toLowerCase() ?? "en";
  return lang.startsWith("es") ? "es" : "en";
}

function sanitizeSubXTargetsByEvent(
  raw: unknown
): Partial<Record<WcaEventId, number[]>> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const result: Partial<Record<WcaEventId, number[]>> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!isWcaEventId(key) || !Array.isArray(val)) continue;
    const cleaned = [
      ...new Set(
        val.filter(
          (n): n is number =>
            typeof n === "number" && Number.isFinite(n) && n > 0 && n <= 3600
        )
      ),
    ].sort((a, b) => a - b);
    if (cleaned.length > 0) {
      result[key] = cleaned;
    }
  }
  return result;
}

const VALID_TIMER_FONTS = new Set<string>(TIMER_FONT_OPTIONS.map((f) => f.id));
const VALID_UI_FONTS = new Set<string>(UI_FONT_OPTIONS.map((f) => f.id));

export function loadUserSettings(): UserSettings {
  if (typeof window === "undefined") {
    return DEFAULT_USER_SETTINGS;
  }

  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_USER_SETTINGS,
        locale: detectBrowserLocale(),
      };
    }

    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      locale:
        parsed.locale === "es" || parsed.locale === "en"
          ? parsed.locale
          : detectBrowserLocale(),
      theme: isThemePresetId(parsed.theme) ? parsed.theme : "dark",
      customColors: sanitizeCustomColors(parsed.customColors),
      timerFont:
        typeof parsed.timerFont === "string" &&
        VALID_TIMER_FONTS.has(parsed.timerFont)
          ? (parsed.timerFont as TimerFontId)
          : "jetbrains-mono",
      uiFont:
        typeof parsed.uiFont === "string" && VALID_UI_FONTS.has(parsed.uiFont)
          ? (parsed.uiFont as UiFontId)
          : "inter",
      timerFontWeight:
        parsed.timerFontWeight === 400 ||
        parsed.timerFontWeight === 500 ||
        parsed.timerFontWeight === 600 ||
        parsed.timerFontWeight === 700
          ? parsed.timerFontWeight
          : 500,
      bgImageSource:
        parsed.bgImageSource === "url" || parsed.bgImageSource === "upload"
          ? parsed.bgImageSource
          : "none",
      bgImageUrl:
        typeof parsed.bgImageUrl === "string" ? parsed.bgImageUrl.slice(0, 2048) : "",
      bgImageOpacity: clampNumber(parsed.bgImageOpacity, 0, 100, 35),
      bgImageBlur: clampNumber(parsed.bgImageBlur, 0, 20, 0),
      panelOpacity: clampNumber(parsed.panelOpacity, 25, 100, 95),
      precision: parsed.precision === 3 ? 3 : 2,
      inspectionEnabled: Boolean(parsed.inspectionEnabled),
      inspectionAudioMode:
        parsed.inspectionAudioMode === "off" ||
        parsed.inspectionAudioMode === "beeps" ||
        parsed.inspectionAudioMode === "voice" ||
        parsed.inspectionAudioMode === "both"
          ? parsed.inspectionAudioMode
          : "beeps",
      holdDelayMs:
        parsed.holdDelayMs === 0 ||
        parsed.holdDelayMs === 300 ||
        parsed.holdDelayMs === 550
          ? parsed.holdDelayMs
          : 300,
      mouseStartEnabled: Boolean(parsed.mouseStartEnabled),
      hideTimeWhileSolving: Boolean(parsed.hideTimeWhileSolving),
      entryMode: parsed.entryMode === "manual" ? "manual" : "timer",
      showScramblePreview:
        typeof parsed.showScramblePreview === "boolean"
          ? parsed.showScramblePreview
          : true,
      previewMode: parsed.previewMode === "3D" ? "3D" : "2D",
      cornerWidget: parsed.cornerWidget === "trend" ? "trend" : "scramble",
      cornerWidgetPosition:
        parsed.cornerWidgetPosition === "bottom-left"
          ? "bottom-left"
          : "bottom-right",
      cornerWidgetWidthPx: clampNumber(parsed.cornerWidgetWidthPx, 180, 520, 244),
      cornerWidgetHeightPx: clampNumber(parsed.cornerWidgetHeightPx, 140, 440, 196),
      sidebarOpen:
        typeof parsed.sidebarOpen === "boolean" ? parsed.sidebarOpen : true,
      sidebarSide: parsed.sidebarSide === "right" ? "right" : "left",
      sidebarWidthPx: clampNumber(parsed.sidebarWidthPx, 200, 460, 256),
      timerScale: clampNumber(parsed.timerScale, 0, 200, 100),
      scrambleScale: clampNumber(parsed.scrambleScale, 0, 200, 100),
      sidebarFontScale: clampNumber(parsed.sidebarFontScale, 0, 200, 100),
      showInlineAverages:
        typeof parsed.showInlineAverages === "boolean"
          ? parsed.showInlineAverages
          : true,
      activeEventId:
        typeof parsed.activeEventId === "string" &&
        isWcaEventId(parsed.activeEventId)
          ? parsed.activeEventId
          : DEFAULT_EVENT_ID,
      activeSessionId:
        typeof parsed.activeSessionId === "string" &&
        parsed.activeSessionId.trim().length > 0
          ? parsed.activeSessionId
          : null,
      subXTargetsByEvent: sanitizeSubXTargetsByEvent(parsed.subXTargetsByEvent),
    };
  } catch {
    return DEFAULT_USER_SETTINGS;
  }
}

export function saveUserSettings(settings: UserSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private mode failures
  }
}
