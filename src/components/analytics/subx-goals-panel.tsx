"use client";

import * as React from "react";
import type { ECBasicOption } from "echarts/types/dist/shared";
import { Flame, Plus, RotateCcw, X } from "lucide-react";
import {
  formatSubXLabel,
  getSubXTargetsForEvent,
  parseSubXTargetInput,
  type SubXMetric,
} from "@/domain/analytics/analytics";
import { getWcaEvent, type WcaEventId } from "@/domain/events/wca-events";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/i18n/use-translation";
import { useSettingsStore } from "@/store/use-settings-store";
import { EChartCanvas, getChartPalette } from "./echart-canvas";

interface SubXGoalsPanelProps {
  eventId: WcaEventId;
  metrics: SubXMetric[];
  theme: "dark" | "light";
}

export function SubXGoalsPanel({
  eventId,
  metrics,
  theme,
}: SubXGoalsPanelProps) {
  const t = useTranslation();
  const subXTargetsByEvent = useSettingsStore((s) => s.subXTargetsByEvent);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const [draft, setDraft] = React.useState("");
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const event = getWcaEvent(eventId);
  const currentTargets = getSubXTargetsForEvent(subXTargetsByEvent, eventId);
  const hasCustomTargets = Boolean(subXTargetsByEvent[eventId]);
  const palette = getChartPalette(theme);

  const saveTargetsForEvent = (nextTargets: number[]) => {
    updateSettings({
      subXTargetsByEvent: {
        ...subXTargetsByEvent,
        [eventId]: nextTargets,
      },
    });
  };

  const handleAddTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseSubXTargetInput(draft);
    if (parsed === null) {
      setFeedback(t.analytics.targetInvalid);
      return;
    }
    if (currentTargets.includes(parsed)) {
      setFeedback(t.analytics.targetDuplicate);
      return;
    }
    const next = [...currentTargets, parsed].sort((a, b) => a - b);
    saveTargetsForEvent(next);
    setDraft("");
    setFeedback(null);
  };

  const handleRemoveTarget = (targetSec: number) => {
    if (currentTargets.length <= 1) return;
    saveTargetsForEvent(currentTargets.filter((v) => v !== targetSec));
    setFeedback(null);
  };

  const handleResetEventTargets = () => {
    const nextMap = { ...subXTargetsByEvent };
    delete nextMap[eventId];
    updateSettings({ subXTargetsByEvent: nextMap });
    setFeedback(null);
  };

  const chartOption = React.useMemo<ECBasicOption>(() => {
    const labels = metrics.map((m) => formatSubXLabel(m.targetSec));
    const pcts = metrics.map((m) => m.percentage);

    return {
      animation: false,
      grid: { top: 14, right: 44, bottom: 24, left: 72 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: palette.elevated,
        borderColor: palette.borderSubtle,
        borderWidth: 1,
        textStyle: {
          color: palette.textPrimary,
          fontSize: 11,
          fontFamily: "var(--font-jetbrains-mono), monospace",
        },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [];
          const first = list[0] as { dataIndex?: number } | undefined;
          const m =
            typeof first?.dataIndex === "number"
              ? metrics[first.dataIndex]
              : undefined;
          if (!m) return "";
          return `<div><strong>${formatSubXLabel(m.targetSec)}</strong></div><div>${m.count}/${m.validCount} (${m.percentage}%)</div>`;
        },
      },
      xAxis: {
        type: "value",
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: {
          color: palette.textMuted,
          fontSize: 10,
          formatter: "{value}%",
          fontFamily: "var(--font-jetbrains-mono), monospace",
        },
      },
      yAxis: {
        type: "category",
        inverse: true,
        data: labels,
        axisLine: { lineStyle: { color: palette.borderSubtle } },
        axisLabel: {
          color: palette.textSecondary,
          fontSize: 11,
          fontFamily: "var(--font-jetbrains-mono), monospace",
        },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 20,
          data: pcts,
          itemStyle: {
            color: "#22c55e",
            borderRadius: [0, 3, 3, 0],
          },
          label: {
            show: true,
            position: "right",
            formatter: "{c}%",
            color: palette.textPrimary,
            fontSize: 10,
            fontFamily: "var(--font-jetbrains-mono), monospace",
          },
        },
      ],
    };
  }, [metrics, palette]);

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Add Custom Goal Form (Scoped to Active Event) */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="rounded border border-border-strong bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-medium text-fg-primary shrink-0">
              {event.shortName}
            </span>
            <p className="text-[11px] text-fg-muted truncate">
              {t.analytics.subXHint}
            </p>
          </div>

          <form
            onSubmit={handleAddTarget}
            className="flex items-center gap-1.5 shrink-0"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (feedback) setFeedback(null);
              }}
              placeholder={t.analytics.addTargetPlaceholder}
              className="h-7 w-36 rounded-md border border-border-subtle bg-canvas px-2.5 font-mono text-xs text-fg-primary placeholder:font-sans placeholder:text-fg-muted focus:border-border-strong focus:outline-none"
            />
            <Button type="submit" size="sm" variant="secondary">
              <Plus className="h-3.5 w-3.5" />
              {t.analytics.addTargetButton}
            </Button>
            {hasCustomTargets && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleResetEventTargets}
                title={t.analytics.resetEventTargets}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            )}
          </form>
        </div>

        {feedback && (
          <p className="text-[11px] text-[var(--timer-warn)] text-right">
            {feedback}
          </p>
        )}
      </div>

      {/* Cards + Horizontal Comparison Chart */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 min-h-[260px]">
        <div className="space-y-2 overflow-y-auto max-h-72 pr-1">
          {metrics.map((m) => {
            const label = formatSubXLabel(m.targetSec);
            return (
              <div
                key={m.targetSec}
                className="rounded-md border border-border-subtle bg-canvas px-3 py-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-fg-primary">
                      {label}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-fg-muted">
                      {m.count}/{m.validCount}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[var(--timer-ready)]">
                      {m.percentage}%
                    </span>
                    {currentTargets.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove ${label}`}
                        onClick={() => handleRemoveTarget(m.targetSec)}
                        className="text-fg-muted hover:text-fg-primary transition-colors cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Clean Progress Bar */}
                <div className="h-1.5 w-full rounded-full bg-elevated overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--timer-ready)] transition-all duration-150"
                    style={{ width: `${Math.min(100, m.percentage)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[10px] text-fg-muted font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Flame className="h-3 w-3 text-[var(--timer-warn)]" />
                    {t.analytics.currentStreak}: {m.currentStreak}
                  </span>
                  <span>
                    {t.analytics.bestStreak}: {m.bestStreak}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-md border border-border-subtle bg-canvas p-2 h-[260px] sm:h-[290px] w-full">
          <EChartCanvas option={chartOption} />
        </div>
      </div>
    </div>
  );
}
