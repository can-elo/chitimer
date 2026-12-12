"use client";

import * as React from "react";
import {
  ArrowLeftRight,
  BarChart3,
  Box,
  Cloud,
  CloudOff,
  HelpCircle,
  Keyboard,
  Moon,
  PanelLeft,
  Settings,
  Sun,
  Timer,
  User,
} from "lucide-react";
import {
  getWcaEvent,
  WCA_EVENTS,
  type WcaEventId,
} from "@/domain/events/wca-events";
import { isLightTheme } from "@/domain/themes/presets";
import { formatStatValue } from "@/domain/solves/formatting";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip } from "@/components/ui/tooltip";
import { useTranslation } from "@/i18n/use-translation";
import { ACCOUNTS_ENABLED } from "@/lib/feature-flags";
import { cn } from "@/lib/cn";
import { useCloudStore } from "@/store/use-cloud-store";
import { useSessionStore } from "@/store/use-session-store";
import { useSettingsStore } from "@/store/use-settings-store";

interface TopBarProps {
  onEventChange: (eventId: WcaEventId) => void;
  onOpenAnalytics: () => void;
  onOpenImportExport: () => void;
  onOpenAccount: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onToggleMobileSidebar: () => void;
  className?: string;
}

export function TopBar({
  onEventChange,
  onOpenAnalytics,
  onOpenImportExport,
  onOpenAccount,
  onOpenSettings,
  onOpenShortcuts,
  onToggleMobileSidebar,
  className,
}: TopBarProps) {
  const t = useTranslation();

  const activeEventId = useSettingsStore((s) => s.activeEventId);
  const inspectionEnabled = useSettingsStore((s) => s.inspectionEnabled);
  const entryMode = useSettingsStore((s) => s.entryMode);
  const showScramblePreview = useSettingsStore((s) => s.showScramblePreview);
  const sidebarOpen = useSettingsStore((s) => s.sidebarOpen);
  const locale = useSettingsStore((s) => s.locale);
  const theme = useSettingsStore((s) => s.theme);
  const customColors = useSettingsStore((s) => s.customColors);
  const precision = useSettingsStore((s) => s.precision);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const stats = useSessionStore((s) => s.stats);
  const cloudUser = useCloudStore((s) => s.user);
  const syncStatus = useCloudStore((s) => s.syncStatus);

  const currentEvent = getWcaEvent(activeEventId);
  const inspectionActive =
    inspectionEnabled && currentEvent.supportsInspection;

  return (
    <header
      data-timer-ignore="true"
      className={cn(
        "h-12 shrink-0 border-b border-border-subtle panel-translucent backdrop-blur-md px-3 flex items-center justify-between gap-2",
        className
      )}
    >
      {/* Left Cluster: Sidebar Toggle + Wordmark + WCA Event Selector */}
      <div className="flex items-center gap-2 min-w-0">
        {/* Desktop Sidebar Toggle */}
        <Tooltip content={`${t.topbar.sidebarToggle} (Alt+S)`}>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t.topbar.sidebarToggle}
            onClick={() => updateSettings({ sidebarOpen: !sidebarOpen })}
            className="hidden lg:inline-flex"
          >
            <PanelLeft className="h-4 w-4" />
          </Button>
        </Tooltip>

        {/* Mobile History Drawer Trigger */}
        <Button
          size="sm"
          variant="secondary"
          onClick={onToggleMobileSidebar}
          className="lg:hidden gap-1.5 font-mono tabular-nums"
        >
          <PanelLeft className="h-3.5 w-3.5" />
          <span>{stats.count}</span>
          {stats.currentAo5 && (
            <span className="text-fg-muted hidden xs:inline">
              · {formatStatValue(stats.currentAo5, precision)}
            </span>
          )}
        </Button>

        {/* Brand Mark */}
        <div className="hidden sm:flex items-center gap-2 pr-1 select-none">
          <div className="h-5 w-5 rounded-[4px] border border-border-strong bg-elevated flex items-center justify-center">
            <span className="h-2 w-2 rounded-[1px] bg-fg-primary" />
          </div>
          <span className="text-xs font-semibold tracking-tight text-fg-primary">
            {t.common.appName}
          </span>
        </div>

        <span
          className="hidden sm:block h-4 w-px bg-border-subtle"
          aria-hidden="true"
        />

        {/* WCA Event Selector */}
        <Select
          value={activeEventId}
          onValueChange={(value) => onEventChange(value as WcaEventId)}
        >
          <SelectTrigger
            aria-label={t.topbar.eventLabel}
            className="w-[140px] sm:w-[172px]"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {WCA_EVENTS.map((ev) => (
              <SelectItem key={ev.id} value={ev.id}>
                <span className="flex items-center justify-between gap-3">
                  <span>{ev.name}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Right Cluster: Quick Controls */}
      <div className="flex items-center gap-1">
        <Tooltip content={`${t.topbar.inspectionToggle} (Alt+I)`}>
          <Button
            size="sm"
            variant={inspectionActive ? "active" : "ghost"}
            aria-label={t.topbar.inspectionToggle}
            disabled={!currentEvent.supportsInspection}
            onClick={() =>
              updateSettings({ inspectionEnabled: !inspectionEnabled })
            }
            className={cn(
              "gap-1.5 font-mono",
              inspectionActive &&
                "border-[var(--timer-warn)]/50 text-[var(--timer-warn)]"
            )}
          >
            <Timer className="h-3.5 w-3.5" />
            <span className="hidden md:inline">15s</span>
          </Button>
        </Tooltip>

        <Tooltip content={`${t.topbar.manualModeToggle} (Alt+M)`}>
          <Button
            size="icon"
            variant={entryMode === "manual" ? "active" : "ghost"}
            aria-label={t.topbar.manualModeToggle}
            onClick={() =>
              updateSettings({
                entryMode: entryMode === "manual" ? "timer" : "manual",
              })
            }
          >
            <Keyboard className="h-4 w-4" />
          </Button>
        </Tooltip>

        <Tooltip content={`${t.topbar.analytics} (Alt+A)`}>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t.topbar.analytics}
            onClick={onOpenAnalytics}
          >
            <BarChart3 className="h-4 w-4" />
          </Button>
        </Tooltip>

        <Tooltip content={t.topbar.importExport}>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t.topbar.importExport}
            onClick={onOpenImportExport}
          >
            <ArrowLeftRight className="h-4 w-4" />
          </Button>
        </Tooltip>

        <Tooltip content={t.topbar.previewToggle}>
          <Button
            size="icon"
            variant={showScramblePreview ? "active" : "ghost"}
            aria-label={t.topbar.previewToggle}
            onClick={() =>
              updateSettings({ showScramblePreview: !showScramblePreview })
            }
            className="hidden sm:inline-flex"
          >
            <Box className="h-4 w-4" />
          </Button>
        </Tooltip>

        <Tooltip content={t.topbar.language}>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              updateSettings({ locale: locale === "en" ? "es" : "en" })
            }
            className="font-mono text-[11px] uppercase px-2"
          >
            {locale}
          </Button>
        </Tooltip>

        <Tooltip content={t.topbar.theme}>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t.topbar.theme}
            onClick={() =>
              updateSettings({
                theme: isLightTheme(theme, customColors) ? "dark" : "light",
              })
            }
          >
            {isLightTheme(theme, customColors) ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </Button>
        </Tooltip>

        <Tooltip content={`${t.topbar.shortcuts} (?)`}>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t.topbar.shortcuts}
            onClick={onOpenShortcuts}
            className="hidden sm:inline-flex"
          >
            <HelpCircle className="h-4 w-4" />
          </Button>
        </Tooltip>

        {ACCOUNTS_ENABLED && (
          <Tooltip content={t.topbar.account}>
            <Button
              size="icon"
              variant={cloudUser ? "active" : "ghost"}
              aria-label={t.topbar.account}
              onClick={onOpenAccount}
              className="relative"
            >
              {cloudUser ? (
                syncStatus === "offline" ? (
                  <CloudOff className="h-4 w-4 text-[var(--timer-warn)]" />
                ) : (
                  <Cloud
                    className={cn(
                      "h-4 w-4",
                      syncStatus === "synced" && "text-[var(--timer-ready)]",
                      syncStatus === "error" && "text-[var(--timer-danger)]"
                    )}
                  />
                )
              ) : (
                <User className="h-4 w-4" />
              )}
            </Button>
          </Tooltip>
        )}

        <Tooltip content={t.topbar.settings}>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t.topbar.settings}
            onClick={onOpenSettings}
          >
            <Settings className="h-4 w-4" />
          </Button>
        </Tooltip>
      </div>
    </header>
  );
}
