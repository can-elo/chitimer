"use client";

import * as React from "react";
import {
  Activity,
  BarChart3,
  Target,
  Trophy,
} from "lucide-react";
import {
  buildConsistencyAnalytics,
  buildPbEvolution,
  buildTimeSeriesAnalytics,
  computeSubXMetrics,
  getSubXTargetsForEvent,
} from "@/domain/analytics/analytics";
import { getWcaEvent } from "@/domain/events/wca-events";
import { isLightTheme } from "@/domain/themes/presets";
import type { Solve } from "@/domain/solves/types";
import { storageRepository } from "@/infrastructure/storage/dexie-repository";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useSessionStore } from "@/store/use-session-store";
import { useSettingsStore } from "@/store/use-settings-store";
import { ConsistencyChart } from "./consistency-chart";
import { PbEvolutionChart } from "./pb-evolution-chart";
import { SubXGoalsPanel } from "./subx-goals-panel";
import { TrendScatterChart } from "./trend-scatter-chart";

interface AnalyticsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type AnalyticsTab = "trend" | "pb" | "consistency" | "subx";
type AnalyticsScope = "session" | "global";

const EMPTY_SOLVES: Solve[] = [];

export function AnalyticsDialog({ open, onOpenChange }: AnalyticsDialogProps) {
  const t = useTranslation();

  const activeEventId = useSettingsStore((s) => s.activeEventId);
  const precision = useSettingsStore((s) => s.precision);
  const themePreset = useSettingsStore((s) => s.theme);
  const customColors = useSettingsStore((s) => s.customColors);
  const theme: "dark" | "light" = isLightTheme(themePreset, customColors)
    ? "light"
    : "dark";
  const subXTargetsByEvent = useSettingsStore((s) => s.subXTargetsByEvent);

  const activeSession = useSessionStore((s) => s.activeSession);
  const sessionSolves = useSessionStore((s) => s.solves);

  const [tab, setTab] = React.useState<AnalyticsTab>("trend");
  const [scope, setScope] = React.useState<AnalyticsScope>("session");
  const [globalResult, setGlobalResult] = React.useState<{
    key: string;
    solves: Solve[];
  } | null>(null);

  const event = getWcaEvent(activeEventId);
  const globalKey = `${activeEventId}:${sessionSolves.length}:${open ? "1" : "0"}`;
  const loadingGlobal =
    open && scope === "global" && globalResult?.key !== globalKey;

  React.useEffect(() => {
    if (!open || scope !== "global") return;
    let cancelled = false;

    void storageRepository
      .listSolvesByEvent(activeEventId)
      .then((list) => {
        if (!cancelled) {
          setGlobalResult({ key: globalKey, solves: list });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setGlobalResult({ key: globalKey, solves: [] });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, scope, activeEventId, globalKey]);

  const targetSolves = React.useMemo(
    () =>
      scope === "global"
        ? (globalResult?.solves ?? EMPTY_SOLVES)
        : sessionSolves,
    [globalResult, scope, sessionSolves]
  );

  const timeSeries = React.useMemo(
    () => (open ? buildTimeSeriesAnalytics(targetSolves) : null),
    [open, targetSolves]
  );

  const pbEvolution = React.useMemo(
    () => (open ? buildPbEvolution(targetSolves) : null),
    [open, targetSolves]
  );

  const consistency = React.useMemo(
    () => (open ? buildConsistencyAnalytics(targetSolves) : null),
    [open, targetSolves]
  );

  const eventTargets = React.useMemo(
    () => getSubXTargetsForEvent(subXTargetsByEvent, activeEventId),
    [subXTargetsByEvent, activeEventId]
  );

  const subXMetrics = React.useMemo(
    () => (open ? computeSubXMetrics(targetSolves, eventTargets) : []),
    [open, targetSolves, eventTargets]
  );

  const tabs: Array<{
    id: AnalyticsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "trend", label: t.analytics.tabTrend, icon: Activity },
    { id: "pb", label: t.analytics.tabPb, icon: Trophy },
    { id: "consistency", label: t.analytics.tabConsistency, icon: BarChart3 },
    { id: "subx", label: t.analytics.tabSubX, icon: Target },
  ];

  const hasEnoughData = (timeSeries?.validCount ?? 0) >= 2;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col overflow-hidden p-0">
        {/* Top Header + Scope Toggle */}
        <div className="border-b border-border-subtle px-5 pt-5 pb-3.5 shrink-0 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3 pr-8">
            <DialogHeader className="mb-0 pr-0">
              <DialogTitle>
                {t.analytics.title} —{" "}
                {scope === "session"
                  ? activeSession?.name ?? event.shortName
                  : `${event.name}`}
              </DialogTitle>
              <DialogDescription>{t.analytics.description}</DialogDescription>
            </DialogHeader>

            {/* Session vs Global Scope Switcher */}
            <div className="inline-flex rounded-md border border-border-subtle bg-canvas p-0.5 shrink-0">
              {(["session", "global"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setScope(mode)}
                  className={cn(
                    "px-2.5 py-1 text-[11px] font-medium rounded-sm transition-colors cursor-pointer",
                    scope === mode
                      ? "bg-elevated text-fg-primary"
                      : "text-fg-muted hover:text-fg-secondary"
                  )}
                >
                  {mode === "session"
                    ? t.analytics.scopeSession
                    : t.analytics.scopeGlobal}
                </button>
              ))}
            </div>
          </div>

          {/* Tabs Bar */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {tabs.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-border-strong bg-elevated text-fg-primary"
                        : "border-transparent text-fg-secondary hover:bg-hover hover:text-fg-primary"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <span className="hidden sm:inline font-mono tabular-nums text-[11px] text-fg-muted">
              {targetSolves.length} {t.sidebar.solvesCount}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          {loadingGlobal ? (
            <div className="h-72 flex items-center justify-center text-xs font-mono text-fg-muted animate-pulse">
              Loading…
            </div>
          ) : tab === "subx" ? (
            <SubXGoalsPanel
              eventId={activeEventId}
              metrics={subXMetrics}
              theme={theme}
            />
          ) : !hasEnoughData ? (
            <div className="h-72 flex flex-col items-center justify-center text-center px-6">
              <p className="text-sm font-medium text-fg-primary">
                {t.analytics.emptyTitle}
              </p>
              <p className="mt-1 text-xs text-fg-muted max-w-sm">
                {t.analytics.emptyHint}
              </p>
            </div>
          ) : (
            <>
              {tab === "trend" && timeSeries && (
                <TrendScatterChart
                  data={timeSeries}
                  precision={precision}
                  theme={theme}
                />
              )}
              {tab === "pb" && pbEvolution && (
                <PbEvolutionChart
                  data={pbEvolution}
                  totalCount={targetSolves.length}
                  precision={precision}
                  theme={theme}
                />
              )}
              {tab === "consistency" && consistency && timeSeries && (
                <ConsistencyChart
                  data={consistency}
                  totalCount={timeSeries.totalCount}
                  plusTwoCount={timeSeries.plusTwoCount}
                  dnfCount={timeSeries.dnfCount}
                  precision={precision}
                  theme={theme}
                />
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
