"use client";

import * as React from "react";
import {
  Bluetooth,
  Check,
  Cpu,
  Image as ImageIcon,
  Mic,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  Trash2,
  Upload,
} from "lucide-react";
import type { DisplayPrecision } from "@/domain/solves/types";
import {
  getPresetColors,
  THEME_PRESETS,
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
import type {
  HoldDelayOption,
  InspectionAudioMode,
  Locale,
  PreviewMode,
} from "@/infrastructure/storage/settings-storage";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useHardwareStore } from "@/store/use-hardware-store";
import { useSettingsStore } from "@/store/use-settings-store";

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type SettingsTab = "timer" | "appearance" | "hardware";

function SettingRow({
  label,
  hint,
  control,
}: {
  label: string;
  hint?: string;
  control: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <p className="text-xs font-medium text-fg-primary">{label}</p>
        {hint && <p className="text-[11px] text-fg-muted mt-0.5">{hint}</p>}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}

function PercentSliderRow({
  label,
  value,
  min = 0,
  max = 200,
  step = 5,
  unit = "%",
  defaultValue = 100,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  defaultValue?: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="py-2.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-fg-primary">{label}</span>
        <div className="flex items-center gap-1.5">
          {value !== defaultValue && (
            <button
              type="button"
              onClick={() => onChange(defaultValue)}
              title={`Reset (${defaultValue}${unit})`}
              className="text-fg-muted hover:text-fg-primary transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
          <span className="font-mono tabular-nums text-xs text-fg-secondary w-12 text-right">
            {value}
            {unit}
          </span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-full bg-elevated accent-accent cursor-pointer"
      />
    </div>
  );
}

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const t = useTranslation();
  const [tab, setTab] = React.useState<SettingsTab>("timer");

  const precision = useSettingsStore((s) => s.precision);
  const holdDelayMs = useSettingsStore((s) => s.holdDelayMs);
  const mouseStartEnabled = useSettingsStore((s) => s.mouseStartEnabled);
  const hideTimeWhileSolving = useSettingsStore((s) => s.hideTimeWhileSolving);
  const inspectionEnabled = useSettingsStore((s) => s.inspectionEnabled);
  const inspectionAudioMode = useSettingsStore((s) => s.inspectionAudioMode);
  const theme = useSettingsStore((s) => s.theme);
  const customColors = useSettingsStore((s) => s.customColors);
  const timerFont = useSettingsStore((s) => s.timerFont);
  const uiFont = useSettingsStore((s) => s.uiFont);
  const timerFontWeight = useSettingsStore((s) => s.timerFontWeight);
  const bgImageSource = useSettingsStore((s) => s.bgImageSource);
  const bgImageUrl = useSettingsStore((s) => s.bgImageUrl);
  const bgImageOpacity = useSettingsStore((s) => s.bgImageOpacity);
  const bgImageBlur = useSettingsStore((s) => s.bgImageBlur);
  const panelOpacity = useSettingsStore((s) => s.panelOpacity);
  const locale = useSettingsStore((s) => s.locale);
  const showScramblePreview = useSettingsStore((s) => s.showScramblePreview);
  const previewMode = useSettingsStore((s) => s.previewMode);
  const cornerWidgetPosition = useSettingsStore((s) => s.cornerWidgetPosition);
  const sidebarSide = useSettingsStore((s) => s.sidebarSide);
  const timerScale = useSettingsStore((s) => s.timerScale);
  const scrambleScale = useSettingsStore((s) => s.scrambleScale);
  const sidebarFontScale = useSettingsStore((s) => s.sidebarFontScale);
  const showInlineAverages = useSettingsStore((s) => s.showInlineAverages);

  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const updateCustomColors = useSettingsStore((s) => s.updateCustomColors);
  const setUploadedWallpaper = useSettingsStore((s) => s.setUploadedWallpaper);
  const removeWallpaper = useSettingsStore((s) => s.removeWallpaper);
  const resetSettings = useSettingsStore((s) => s.resetSettings);

  const stackmatStatus = useHardwareStore((s) => s.stackmatStatus);
  const stackmatSignalLevel = useHardwareStore((s) => s.stackmatSignalLevel);
  const stackmatError = useHardwareStore((s) => s.stackmatError);
  const connectStackmat = useHardwareStore((s) => s.connectStackmat);
  const disconnectStackmat = useHardwareStore((s) => s.disconnectStackmat);

  const bluetoothStatus = useHardwareStore((s) => s.bluetoothStatus);
  const bluetoothDeviceName = useHardwareStore((s) => s.bluetoothDeviceName);
  const bluetoothBattery = useHardwareStore((s) => s.bluetoothBattery);
  const bluetoothAutoTimer = useHardwareStore((s) => s.bluetoothAutoTimer);
  const bluetoothError = useHardwareStore((s) => s.bluetoothError);
  const connectBluetooth = useHardwareStore((s) => s.connectBluetooth);
  const disconnectBluetooth = useHardwareStore((s) => s.disconnectBluetooth);
  const setBluetoothAutoTimer = useHardwareStore(
    (s) => s.setBluetoothAutoTimer
  );

  const [bgUrlDraft, setBgUrlDraft] = React.useState(bgImageUrl);
  const bgFileInputRef = React.useRef<HTMLInputElement | null>(null);

  const tabs: Array<{
    id: SettingsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "timer", label: t.settings.tabTimer, icon: Timer },
    { id: "appearance", label: t.settings.tabAppearance, icon: Palette },
    { id: "hardware", label: t.settings.tabHardware, icon: Cpu },
  ];

  const isStackmatConnected =
    stackmatStatus === "listening" || stackmatStatus === "connected";
  const isBtConnected = bluetoothStatus === "connected";

  const colorFields: Array<{
    key: keyof CustomThemeColors;
    label: string;
  }> = [
    { key: "bgCanvas", label: t.settings.colorBgCanvas },
    { key: "bgSurface", label: t.settings.colorBgSurface },
    { key: "bgElevated", label: t.settings.colorBgElevated },
    { key: "borderSubtle", label: t.settings.colorBorder },
    { key: "textPrimary", label: t.settings.colorTextPrimary },
    { key: "textSecondary", label: t.settings.colorTextSecondary },
    { key: "timerIdle", label: t.settings.colorTimerIdle },
    { key: "timerHolding", label: t.settings.colorTimerHold },
    { key: "timerReady", label: t.settings.colorTimerReady },
    { key: "timerWarn", label: t.settings.colorTimerWarn },
    { key: "timerDanger", label: t.settings.colorTimerDanger },
  ];

  const handleWallpaperUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        void setUploadedWallpaper(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyBgUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = bgUrlDraft.trim();
    if (!cleaned) return;
    updateSettings({ bgImageSource: "url", bgImageUrl: cleaned });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t.settings.title}</DialogTitle>
          <DialogDescription>{t.settings.description}</DialogDescription>
        </DialogHeader>

        {/* Tab Bar */}
        <div className="grid grid-cols-3 rounded-md border border-border-subtle bg-canvas p-0.5 mb-4">
          {tabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "h-8 rounded-sm text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer",
                  tab === item.id
                    ? "bg-elevated text-fg-primary"
                    : "text-fg-muted hover:text-fg-secondary"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-5">
          {tab === "timer" && (
            <>
              <section>
                <h3 className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted pb-1 border-b border-border-subtle">
                  {t.settings.sectionTimer}
                </h3>
                <div className="divide-y divide-border-subtle/60">
                  <SettingRow
                    label={t.settings.precision}
                    hint={t.settings.precisionHint}
                    control={
                      <Select
                        value={String(precision)}
                        onValueChange={(v) =>
                          updateSettings({
                            precision: Number(v) as DisplayPrecision,
                          })
                        }
                      >
                        <SelectTrigger className="w-40">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="2">
                            {t.settings.decimals2}
                          </SelectItem>
                          <SelectItem value="3">
                            {t.settings.decimals3}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    }
                  />

                  <SettingRow
                    label={t.settings.holdDelay}
                    hint={t.settings.holdDelayHint}
                    control={
                      <Select
                        value={String(holdDelayMs)}
                        onValueChange={(v) =>
                          updateSettings({
                            holdDelayMs: Number(v) as HoldDelayOption,
                          })
                        }
                      >
                        <SelectTrigger className="w-28 font-mono">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="0">0 ms</SelectItem>
                          <SelectItem value="300">300 ms</SelectItem>
                          <SelectItem value="550">550 ms</SelectItem>
                        </SelectContent>
                      </Select>
                    }
                  />

                  <SettingRow
                    label={t.settings.mouseStart}
                    hint={t.settings.mouseStartHint}
                    control={
                      <Switch
                        checked={mouseStartEnabled}
                        onCheckedChange={(checked) =>
                          updateSettings({ mouseStartEnabled: checked })
                        }
                      />
                    }
                  />

                  <SettingRow
                    label={t.settings.hideTime}
                    hint={t.settings.hideTimeHint}
                    control={
                      <Switch
                        checked={hideTimeWhileSolving}
                        onCheckedChange={(checked) =>
                          updateSettings({ hideTimeWhileSolving: checked })
                        }
                      />
                    }
                  />
                </div>
              </section>

              <section>
                <h3 className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted pb-1 border-b border-border-subtle">
                  {t.settings.sectionInspection}
                </h3>
                <div className="divide-y divide-border-subtle/60">
                  <SettingRow
                    label={t.settings.inspectionEnabled}
                    hint={t.settings.inspectionEnabledHint}
                    control={
                      <Switch
                        checked={inspectionEnabled}
                        onCheckedChange={(checked) =>
                          updateSettings({ inspectionEnabled: checked })
                        }
                      />
                    }
                  />

                  <SettingRow
                    label={t.settings.inspectionAudio}
                    hint={t.settings.inspectionAudioHint}
                    control={
                      <Select
                        value={inspectionAudioMode}
                        onValueChange={(v) =>
                          updateSettings({
                            inspectionAudioMode: v as InspectionAudioMode,
                          })
                        }
                      >
                        <SelectTrigger className="w-36">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="off">
                            {t.settings.audioOff}
                          </SelectItem>
                          <SelectItem value="beeps">
                            {t.settings.audioBeeps}
                          </SelectItem>
                          <SelectItem value="voice">
                            {t.settings.audioVoice}
                          </SelectItem>
                          <SelectItem value="both">
                            {t.settings.audioBoth}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    }
                  />
                </div>
              </section>
            </>
          )}

          {tab === "appearance" && (
            <>
              {/* 1. Theme Presets + Custom Theme Studio */}
              <section className="space-y-3">
                <h3 className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted pb-1 border-b border-border-subtle">
                  {t.settings.sectionDisplay}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {THEME_PRESETS.map((preset) => {
                    const active = theme === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => updateSettings({ theme: preset.id })}
                        className={cn(
                          "flex flex-col gap-1.5 rounded-md border p-2 text-left transition-colors cursor-pointer",
                          active
                            ? "border-border-strong bg-elevated"
                            : "border-border-subtle bg-canvas hover:border-border-strong"
                        )}
                      >
                        <div
                          className="h-8 w-full rounded border flex items-center justify-between px-2"
                          style={{
                            backgroundColor: preset.colors.bgCanvas,
                            borderColor: preset.colors.borderSubtle,
                          }}
                        >
                          <span
                            className="font-mono text-[11px] font-semibold tabular-nums"
                            style={{ color: preset.colors.timerIdle }}
                          >
                            09.42
                          </span>
                          <span
                            className="h-3 w-3 rounded-sm border"
                            style={{
                              backgroundColor: preset.colors.bgSurface,
                              borderColor: preset.colors.borderSubtle,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-fg-primary truncate">
                            {locale === "es" ? preset.nameEs : preset.nameEn}
                          </span>
                          {active && (
                            <Check className="h-3 w-3 text-[var(--timer-ready)] shrink-0" />
                          )}
                        </div>
                      </button>
                    );
                  })}

                  {/* 7th Card: Custom 100% Theme */}
                  <button
                    type="button"
                    onClick={() => updateSettings({ theme: "custom" })}
                    className={cn(
                      "flex flex-col gap-1.5 rounded-md border p-2 text-left transition-colors cursor-pointer",
                      theme === "custom"
                        ? "border-border-strong bg-elevated"
                        : "border-border-subtle bg-canvas hover:border-border-strong"
                    )}
                  >
                    <div
                      className="h-8 w-full rounded border flex items-center justify-between px-2"
                      style={{
                        backgroundColor: customColors.bgCanvas,
                        borderColor: customColors.borderSubtle,
                      }}
                    >
                      <span
                        className="font-mono text-[11px] font-semibold tabular-nums"
                        style={{ color: customColors.timerIdle }}
                      >
                        09.42
                      </span>
                      <SlidersHorizontal
                        className="h-3 w-3"
                        style={{ color: customColors.timerReady }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-medium text-fg-primary truncate">
                        {t.settings.customThemePreset}
                      </span>
                      {theme === "custom" && (
                        <Check className="h-3 w-3 text-[var(--timer-ready)] shrink-0" />
                      )}
                    </div>
                  </button>
                </div>

                {/* Custom Color Token Editor (always expanded when Custom theme is active) */}
                {theme === "custom" && (
                  <div className="rounded-md border border-border-subtle bg-canvas p-3 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-fg-primary">
                        {t.settings.customColorsTitle}
                      </span>
                      <Select
                        value=""
                        onValueChange={(presetId) => {
                          if (!presetId) return;
                          updateCustomColors(
                            getPresetColors(
                              presetId as Exclude<ThemePresetId, "custom">
                            )
                          );
                        }}
                      >
                        <SelectTrigger className="h-7 w-40 text-[11px]">
                          <SelectValue placeholder={t.settings.cloneFromPreset} />
                        </SelectTrigger>
                        <SelectContent>
                          {THEME_PRESETS.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {locale === "es" ? p.nameEs : p.nameEn}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {colorFields.map((field) => {
                        const hex = customColors[field.key];
                        return (
                          <label
                            key={field.key}
                            className="flex items-center justify-between gap-2 rounded border border-border-subtle bg-surface px-2.5 py-1.5 cursor-pointer hover:border-border-strong transition-colors"
                          >
                            <span className="text-[11px] text-fg-secondary truncate">
                              {field.label}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono text-[10px] uppercase text-fg-muted">
                                {hex}
                              </span>
                              <input
                                type="color"
                                value={hex}
                                onChange={(e) =>
                                  updateCustomColors({
                                    [field.key]: e.target.value,
                                  })
                                }
                                className="h-5 w-6 rounded border border-border-subtle bg-transparent cursor-pointer p-0"
                              />
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* 2. Background Image & Transparency */}
              <section className="space-y-2.5">
                <h3 className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted pb-1 border-b border-border-subtle">
                  {t.settings.sectionBackground}
                </h3>

                <div className="rounded-md border border-border-subtle bg-canvas p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={bgFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleWallpaperUpload(file);
                      }}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => bgFileInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {t.settings.bgImageUpload}
                    </Button>

                    <form
                      onSubmit={handleApplyBgUrl}
                      className="flex items-center gap-1.5 flex-1 min-w-[200px]"
                    >
                      <input
                        type="url"
                        value={bgUrlDraft}
                        onChange={(e) => setBgUrlDraft(e.target.value)}
                        placeholder={t.settings.bgImageUrlPlaceholder}
                        className="h-7 flex-1 rounded-md border border-border-subtle bg-surface px-2.5 text-xs text-fg-primary placeholder:text-fg-muted focus:border-border-strong focus:outline-none"
                      />
                      <Button type="submit" size="sm" variant="secondary">
                        <ImageIcon className="h-3.5 w-3.5" />
                        {t.settings.bgImageApplyUrl}
                      </Button>
                    </form>

                    {bgImageSource !== "none" && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          setBgUrlDraft("");
                          void removeWallpaper();
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t.settings.bgImageRemove}
                      </Button>
                    )}
                  </div>

                  <div className="divide-y divide-border-subtle/60">
                    {bgImageSource !== "none" && (
                      <>
                        <PercentSliderRow
                          label={t.settings.bgImageOpacity}
                          value={bgImageOpacity}
                          min={0}
                          max={100}
                          step={5}
                          defaultValue={35}
                          onChange={(val) =>
                            updateSettings({ bgImageOpacity: val })
                          }
                        />
                        <PercentSliderRow
                          label={t.settings.bgImageBlur}
                          value={bgImageBlur}
                          min={0}
                          max={20}
                          step={1}
                          unit="px"
                          defaultValue={0}
                          onChange={(val) =>
                            updateSettings({ bgImageBlur: val })
                          }
                        />
                      </>
                    )}
                    <PercentSliderRow
                      label={t.settings.panelOpacity}
                      value={panelOpacity}
                      min={25}
                      max={100}
                      step={5}
                      defaultValue={95}
                      onChange={(val) => updateSettings({ panelOpacity: val })}
                    />
                  </div>
                </div>
              </section>

              {/* 3. Typography & Percentage Scales (0% - 200%) */}
              <section>
                <h3 className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted pb-1 border-b border-border-subtle">
                  {t.settings.sectionTypography}
                </h3>
                <div className="divide-y divide-border-subtle/60">
                  <SettingRow
                    label={t.settings.timerFont}
                    control={
                      <Select
                        value={timerFont}
                        onValueChange={(v) =>
                          updateSettings({ timerFont: v as TimerFontId })
                        }
                      >
                        <SelectTrigger className="w-44 font-mono">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TIMER_FONT_OPTIONS.map((f) => (
                            <SelectItem key={f.id} value={f.id}>
                              {f.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    }
                  />

                  <SettingRow
                    label={t.settings.uiFont}
                    control={
                      <Select
                        value={uiFont}
                        onValueChange={(v) =>
                          updateSettings({ uiFont: v as UiFontId })
                        }
                      >
                        <SelectTrigger className="w-44">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {UI_FONT_OPTIONS.map((f) => (
                            <SelectItem key={f.id} value={f.id}>
                              {f.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    }
                  />

                  <SettingRow
                    label={t.settings.timerWeight}
                    control={
                      <div className="inline-flex rounded-md border border-border-subtle bg-canvas p-0.5">
                        {([400, 500, 600, 700] as TimerFontWeight[]).map(
                          (weight) => (
                            <button
                              key={weight}
                              type="button"
                              onClick={() =>
                                updateSettings({ timerFontWeight: weight })
                              }
                              className={cn(
                                "px-2 py-1 text-[11px] font-mono rounded-sm transition-colors cursor-pointer",
                                timerFontWeight === weight
                                  ? "bg-elevated text-fg-primary"
                                  : "text-fg-muted hover:text-fg-secondary"
                              )}
                            >
                              {weight}
                            </button>
                          )
                        )}
                      </div>
                    }
                  />

                  <PercentSliderRow
                    label={t.settings.timerSize}
                    value={timerScale}
                    min={0}
                    max={200}
                    step={5}
                    defaultValue={100}
                    onChange={(val) => updateSettings({ timerScale: val })}
                  />

                  <PercentSliderRow
                    label={t.settings.scrambleSize}
                    value={scrambleScale}
                    min={0}
                    max={200}
                    step={5}
                    defaultValue={100}
                    onChange={(val) => updateSettings({ scrambleScale: val })}
                  />

                  <PercentSliderRow
                    label={t.settings.sidebarFontSize}
                    value={sidebarFontScale}
                    min={0}
                    max={200}
                    step={5}
                    defaultValue={100}
                    onChange={(val) =>
                      updateSettings({ sidebarFontScale: val })
                    }
                  />
                </div>
              </section>

              {/* 4. Modular Workspace Layout */}
              <section>
                <h3 className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted pb-1 border-b border-border-subtle">
                  {t.settings.sectionLayout}
                </h3>
                <p className="text-[11px] text-fg-muted pt-2 pb-1">
                  {t.settings.resizeHint}
                </p>
                <div className="divide-y divide-border-subtle/60">
                  <SettingRow
                    label={t.settings.language}
                    control={
                      <Select
                        value={locale}
                        onValueChange={(v) =>
                          updateSettings({ locale: v as Locale })
                        }
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="en">English</SelectItem>
                          <SelectItem value="es">Español</SelectItem>
                        </SelectContent>
                      </Select>
                    }
                  />

                  <SettingRow
                    label={t.settings.sidebarSide}
                    control={
                      <Select
                        value={sidebarSide}
                        onValueChange={(v) =>
                          updateSettings({ sidebarSide: v as SidebarSide })
                        }
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="left">
                            {t.settings.sideLeft}
                          </SelectItem>
                          <SelectItem value="right">
                            {t.settings.sideRight}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    }
                  />

                  <SettingRow
                    label={t.settings.showPreview}
                    hint={t.settings.showPreviewHint}
                    control={
                      <Switch
                        checked={showScramblePreview}
                        onCheckedChange={(checked) =>
                          updateSettings({ showScramblePreview: checked })
                        }
                      />
                    }
                  />

                  <SettingRow
                    label={t.settings.cornerPosition}
                    control={
                      <Select
                        value={cornerWidgetPosition}
                        onValueChange={(v) =>
                          updateSettings({
                            cornerWidgetPosition: v as CornerWidgetPosition,
                          })
                        }
                      >
                        <SelectTrigger className="w-36">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="bottom-right">
                            {t.settings.cornerBottomRight}
                          </SelectItem>
                          <SelectItem value="bottom-left">
                            {t.settings.cornerBottomLeft}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    }
                  />

                  <SettingRow
                    label={t.settings.previewMode}
                    control={
                      <Select
                        value={previewMode}
                        onValueChange={(v) =>
                          updateSettings({ previewMode: v as PreviewMode })
                        }
                      >
                        <SelectTrigger className="w-28 font-mono">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="2D">2D</SelectItem>
                          <SelectItem value="3D">3D</SelectItem>
                        </SelectContent>
                      </Select>
                    }
                  />

                  <SettingRow
                    label={t.settings.inlineAverages}
                    hint={t.settings.inlineAveragesHint}
                    control={
                      <Switch
                        checked={showInlineAverages}
                        onCheckedChange={(checked) =>
                          updateSettings({ showInlineAverages: checked })
                        }
                      />
                    }
                  />
                </div>
              </section>
            </>
          )}

          {tab === "hardware" && (
            <section className="space-y-3">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted pb-1 border-b border-border-subtle">
                {t.settings.sectionHardware}
              </h3>

              {/* Stackmat Card */}
              <div className="rounded-md border border-border-subtle bg-canvas p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Mic className="h-4 w-4 text-fg-secondary mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-fg-primary">
                        {t.hardware.stackmatTitle}
                      </p>
                      <p className="text-[11px] text-fg-muted mt-0.5 leading-relaxed">
                        {t.hardware.stackmatHint}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={isStackmatConnected ? "danger" : "secondary"}
                    disabled={stackmatStatus === "connecting"}
                    onClick={() =>
                      isStackmatConnected
                        ? disconnectStackmat()
                        : void connectStackmat()
                    }
                  >
                    {stackmatStatus === "connecting"
                      ? t.hardware.connecting
                      : isStackmatConnected
                        ? t.hardware.disconnect
                        : t.hardware.connect}
                  </Button>
                </div>

                {isStackmatConnected && (
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-border-subtle/70 text-[11px]">
                    <span className="text-fg-muted">
                      {t.hardware.signalLevel}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="h-1.5 w-24 rounded-full bg-elevated overflow-hidden">
                        <span
                          className="block h-full bg-[var(--timer-ready)] transition-all duration-75"
                          style={{
                            width: `${Math.round(stackmatSignalLevel * 100)}%`,
                          }}
                        />
                      </span>
                      <span className="font-mono text-fg-secondary">
                        {stackmatStatus === "connected"
                          ? t.hardware.connected
                          : t.hardware.listening}
                      </span>
                    </div>
                  </div>
                )}

                {stackmatError && (
                  <p className="text-[11px] text-[var(--timer-danger)]">
                    {stackmatError}
                  </p>
                )}
              </div>

              {/* Bluetooth Smart Cube Card */}
              <div className="rounded-md border border-border-subtle bg-canvas p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Bluetooth className="h-4 w-4 text-[#3b82f6] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-fg-primary">
                        {t.hardware.bluetoothTitle}
                      </p>
                      <p className="text-[11px] text-fg-muted mt-0.5 leading-relaxed">
                        {t.hardware.bluetoothHint}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={isBtConnected ? "danger" : "secondary"}
                    disabled={bluetoothStatus === "connecting"}
                    onClick={() =>
                      isBtConnected
                        ? disconnectBluetooth()
                        : void connectBluetooth()
                    }
                  >
                    {bluetoothStatus === "connecting"
                      ? t.hardware.connecting
                      : isBtConnected
                        ? t.hardware.disconnect
                        : t.hardware.connect}
                  </Button>
                </div>

                {isBtConnected && (
                  <div className="flex items-center justify-between pt-2 border-t border-border-subtle/70 text-[11px] font-mono">
                    <span className="text-[var(--timer-ready)]">
                      {bluetoothDeviceName} · {t.hardware.connected}
                    </span>
                    {bluetoothBattery !== null && (
                      <span className="text-fg-muted">
                        {t.hardware.battery}: {bluetoothBattery}%
                      </span>
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-border-subtle/70 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-fg-primary">
                      {t.hardware.autoTimer}
                    </p>
                    <p className="text-[11px] text-fg-muted mt-0.5">
                      {t.hardware.autoTimerHint}
                    </p>
                  </div>
                  <Switch
                    checked={bluetoothAutoTimer}
                    onCheckedChange={setBluetoothAutoTimer}
                  />
                </div>

                {bluetoothError && (
                  <p className="text-[11px] text-[var(--timer-danger)]">
                    {bluetoothError}
                  </p>
                )}
              </div>
            </section>
          )}

          <div className="flex justify-between items-center pt-2 border-t border-border-subtle">
            <Button size="sm" variant="ghost" onClick={resetSettings}>
              <RotateCcw className="h-3.5 w-3.5" />
              {t.settings.resetDefaults}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              {t.common.close}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
