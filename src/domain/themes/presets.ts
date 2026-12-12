export type ThemePresetId =
  | "dark"
  | "light"
  | "graphite"
  | "midnight"
  | "forest"
  | "high-contrast"
  | "custom";

export type TimerFontId =
  | "jetbrains-mono"
  | "fira-code"
  | "space-mono"
  | "ibm-plex-mono"
  | "roboto-mono";

export type UiFontId =
  | "inter"
  | "plus-jakarta"
  | "ibm-plex-sans"
  | "space-grotesk";

export type TimerFontWeight = 400 | 500 | 600 | 700;
export type SidebarSide = "left" | "right";
export type CornerWidgetPosition = "bottom-right" | "bottom-left";

export interface CustomThemeColors {
  bgCanvas: string;
  bgSurface: string;
  bgElevated: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  timerIdle: string;
  timerHolding: string;
  timerReady: string;
  timerWarn: string;
  timerDanger: string;
}

export interface ThemePresetDefinition {
  id: Exclude<ThemePresetId, "custom">;
  nameEn: string;
  nameEs: string;
  isLight: boolean;
  colors: CustomThemeColors;
}

export const THEME_PRESETS: readonly ThemePresetDefinition[] = [
  {
    id: "dark",
    nameEn: "Obsidian (Default)",
    nameEs: "Obsidiana (Base)",
    isLight: false,
    colors: {
      bgCanvas: "#0a0a0b",
      bgSurface: "#111113",
      bgElevated: "#17171b",
      borderSubtle: "#23232a",
      textPrimary: "#f4f4f6",
      textSecondary: "#a1a1aa",
      timerIdle: "#fafafa",
      timerHolding: "#ef4444",
      timerReady: "#22c55e",
      timerWarn: "#f59e0b",
      timerDanger: "#ef4444",
    },
  },
  {
    id: "light",
    nameEn: "Paper Light",
    nameEs: "Papel Claro",
    isLight: true,
    colors: {
      bgCanvas: "#fafafb",
      bgSurface: "#ffffff",
      bgElevated: "#f4f4f6",
      borderSubtle: "#e4e4ea",
      textPrimary: "#111113",
      textSecondary: "#52525b",
      timerIdle: "#111113",
      timerHolding: "#dc2626",
      timerReady: "#16a34a",
      timerWarn: "#d97706",
      timerDanger: "#dc2626",
    },
  },
  {
    id: "graphite",
    nameEn: "Warm Graphite",
    nameEs: "Grafito Cálido",
    isLight: false,
    colors: {
      bgCanvas: "#121210",
      bgSurface: "#1a1a17",
      bgElevated: "#22221e",
      borderSubtle: "#2e2d27",
      textPrimary: "#f5f4ef",
      textSecondary: "#aeaca2",
      timerIdle: "#f8f7f2",
      timerHolding: "#ef4444",
      timerReady: "#22c55e",
      timerWarn: "#f59e0b",
      timerDanger: "#ef4444",
    },
  },
  {
    id: "midnight",
    nameEn: "Midnight Slate",
    nameEs: "Pizarra Nocturna",
    isLight: false,
    colors: {
      bgCanvas: "#090d14",
      bgSurface: "#101622",
      bgElevated: "#172030",
      borderSubtle: "#1f2a3d",
      textPrimary: "#eef2f8",
      textSecondary: "#9aa7bd",
      timerIdle: "#f8fafc",
      timerHolding: "#f87171",
      timerReady: "#34d399",
      timerWarn: "#fbbf24",
      timerDanger: "#f87171",
    },
  },
  {
    id: "forest",
    nameEn: "Terminal OLED",
    nameEs: "Terminal OLED",
    isLight: false,
    colors: {
      bgCanvas: "#070b09",
      bgSurface: "#0d1411",
      bgElevated: "#141f1a",
      borderSubtle: "#1c2b24",
      textPrimary: "#edf7f1",
      textSecondary: "#98b0a3",
      timerIdle: "#f0fdf4",
      timerHolding: "#f87171",
      timerReady: "#4ade80",
      timerWarn: "#fbbf24",
      timerDanger: "#f87171",
    },
  },
  {
    id: "high-contrast",
    nameEn: "Pure Black OLED",
    nameEs: "Negro Puro OLED",
    isLight: false,
    colors: {
      bgCanvas: "#000000",
      bgSurface: "#09090b",
      bgElevated: "#141418",
      borderSubtle: "#2e2e36",
      textPrimary: "#ffffff",
      textSecondary: "#c4c4cc",
      timerIdle: "#ffffff",
      timerHolding: "#ff3b30",
      timerReady: "#30d158",
      timerWarn: "#ffd60a",
      timerDanger: "#ff3b30",
    },
  },
] as const;

export const DEFAULT_CUSTOM_COLORS: CustomThemeColors = {
  ...THEME_PRESETS[0]!.colors,
};

export const TIMER_FONT_OPTIONS: ReadonlyArray<{
  id: TimerFontId;
  label: string;
  cssVar: string;
}> = [
  { id: "jetbrains-mono", label: "JetBrains Mono", cssVar: "var(--font-jetbrains-mono)" },
  { id: "fira-code", label: "Fira Code", cssVar: "var(--font-fira-code)" },
  { id: "ibm-plex-mono", label: "IBM Plex Mono", cssVar: "var(--font-ibm-plex-mono)" },
  { id: "roboto-mono", label: "Roboto Mono", cssVar: "var(--font-roboto-mono)" },
  { id: "space-mono", label: "Space Mono", cssVar: "var(--font-space-mono)" },
];

export const UI_FONT_OPTIONS: ReadonlyArray<{
  id: UiFontId;
  label: string;
  cssVar: string;
}> = [
  { id: "inter", label: "Inter", cssVar: "var(--font-inter)" },
  { id: "plus-jakarta", label: "Plus Jakarta Sans", cssVar: "var(--font-plus-jakarta)" },
  { id: "ibm-plex-sans", label: "IBM Plex Sans", cssVar: "var(--font-ibm-plex-sans)" },
  { id: "space-grotesk", label: "Space Grotesk", cssVar: "var(--font-space-grotesk)" },
];

const THEME_ID_SET = new Set<string>([
  ...THEME_PRESETS.map((p) => p.id),
  "custom",
]);

export function isThemePresetId(value: unknown): value is ThemePresetId {
  return typeof value === "string" && THEME_ID_SET.has(value);
}

export function getPresetColors(
  id: Exclude<ThemePresetId, "custom">
): CustomThemeColors {
  const found = THEME_PRESETS.find((p) => p.id === id);
  return { ...(found ?? THEME_PRESETS[0]!).colors };
}

function hexLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return 0;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function isLightTheme(
  theme: ThemePresetId,
  customColors?: CustomThemeColors
): boolean {
  if (theme === "light") return true;
  if (theme === "custom" && customColors) {
    return hexLuminance(customColors.bgCanvas) > 0.55;
  }
  return false;
}

export function getTimerFontCssValue(id: TimerFontId): string {
  const found = TIMER_FONT_OPTIONS.find((f) => f.id === id);
  return `${found?.cssVar ?? "var(--font-jetbrains-mono)"}, ui-monospace, SFMono-Regular, Menlo, monospace`;
}

export function getUiFontCssValue(id: UiFontId): string {
  const found = UI_FONT_OPTIONS.find((f) => f.id === id);
  return `${found?.cssVar ?? "var(--font-inter)"}, ui-sans-serif, system-ui, -apple-system, sans-serif`;
}
