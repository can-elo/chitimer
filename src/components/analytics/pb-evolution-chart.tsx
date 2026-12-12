"use client";

import * as React from "react";
import type { ECBasicOption } from "echarts/types/dist/shared";
import type { PbEvolutionAnalytics } from "@/domain/analytics/analytics";
import { formatTimeMs } from "@/domain/solves/formatting";
import type { DisplayPrecision } from "@/domain/solves/types";
import { useTranslation } from "@/i18n/use-translation";
import { EChartCanvas, getChartPalette } from "./echart-canvas";

interface PbEvolutionChartProps {
  data: PbEvolutionAnalytics;
  totalCount: number;
  precision: DisplayPrecision;
  theme: "dark" | "light";
}

export function PbEvolutionChart({
  data,
  totalCount,
  precision,
  theme,
}: PbEvolutionChartProps) {
  const t = useTranslation();
  const palette = getChartPalette(theme);

  const firstSingle = data.single[0] ?? null;
  const bestSingle = data.single[data.single.length - 1] ?? null;
  const totalDropMs =
    firstSingle && bestSingle ? firstSingle.ms - bestSingle.ms : 0;

  const option = React.useMemo<ECBasicOption>(() => {
    const extendStep = (
      milestones: PbEvolutionAnalytics["single"]
    ): Array<[number, number]> => {
      if (milestones.length === 0) return [];
      const pts = milestones.map(
        (m): [number, number] => [m.index, m.ms / 1000]
      );
      const last = milestones[milestones.length - 1]!;
      if (last.index < totalCount) {
        pts.push([totalCount, last.ms / 1000]);
      }
      return pts;
    };

    const series: unknown[] = [
      {
        name: t.analytics.seriesPbSingle,
        type: "line",
        step: "end",
        symbol: "circle",
        symbolSize: 6,
        lineStyle: { width: 2, color: "#22c55e" },
        itemStyle: { color: "#22c55e" },
        data: extendStep(data.single),
      },
    ];

    if (data.ao5.length > 0) {
      series.push({
        name: t.analytics.seriesPbAo5,
        type: "line",
        step: "end",
        symbol: "circle",
        symbolSize: 5,
        lineStyle: { width: 1.75, color: "#3b82f6" },
        itemStyle: { color: "#3b82f6" },
        data: extendStep(data.ao5),
      });
    }

    if (data.ao12.length > 0) {
      series.push({
        name: t.analytics.seriesPbAo12,
        type: "line",
        step: "end",
        symbol: "circle",
        symbolSize: 5,
        lineStyle: { width: 1.75, color: "#f59e0b" },
        itemStyle: { color: "#f59e0b" },
        data: extendStep(data.ao12),
      });
    }

    return {
      animation: false,
      grid: { top: 32, right: 20, bottom: 32, left: 52 },
      legend: {
        top: 4,
        right: 12,
        textStyle: {
          color: palette.textSecondary,
          fontSize: 11,
          fontFamily: "var(--font-jetbrains-mono), monospace",
        },
        itemWidth: 12,
        itemHeight: 8,
      },
      tooltip: {
        trigger: "axis",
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
          if (list.length === 0) return "";
          const first = list[0] as { value?: [number, number] };
          const solveIdx = first.value?.[0] ?? "";
          const rows = list
            .map((item) => {
              const entry = item as {
                marker?: string;
                seriesName?: string;
                value?: [number, number];
              };
              const sec = entry.value?.[1];
              if (typeof sec !== "number") return "";
              return `<div style="display:flex;justify-content:space-between;gap:14px;"><span>${entry.marker ?? ""}${entry.seriesName ?? ""}</span><strong>${formatTimeMs(Math.round(sec * 1000), precision)}</strong></div>`;
            })
            .join("");
          return `<div style="margin-bottom:4px;color:${palette.textMuted}">#${solveIdx}</div>${rows}`;
        },
      },
      xAxis: {
        type: "value",
        min: 1,
        max: Math.max(2, totalCount),
        minInterval: 1,
        axisLine: { lineStyle: { color: palette.borderSubtle } },
        axisLabel: {
          color: palette.textMuted,
          fontSize: 10,
          fontFamily: "var(--font-jetbrains-mono), monospace",
        },
        splitLine: { show: false },
      },
      yAxis: {
        type: "value",
        scale: true,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: {
          color: palette.textMuted,
          fontSize: 10,
          fontFamily: "var(--font-jetbrains-mono), monospace",
          formatter: (val: number) => formatTimeMs(Math.round(val * 1000), 2),
        },
      },
      series,
    };
  }, [
    data,
    palette,
    precision,
    t.analytics.seriesPbAo12,
    t.analytics.seriesPbAo5,
    t.analytics.seriesPbSingle,
    totalCount,
  ]);

  return (
    <div className="flex flex-col h-full gap-3">
      {/* KPI Milestone Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-md border border-border-subtle bg-canvas px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-fg-muted">
            {t.analytics.pbFirst}
          </p>
          <p className="font-mono tabular-nums text-sm font-semibold text-fg-primary mt-0.5">
            {firstSingle ? formatTimeMs(firstSingle.ms, precision) : "—"}
          </p>
        </div>
        <div className="rounded-md border border-border-subtle bg-canvas px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-fg-muted">
            {t.analytics.pbLatest}
          </p>
          <p className="font-mono tabular-nums text-sm font-semibold text-[var(--timer-ready)] mt-0.5">
            {bestSingle ? formatTimeMs(bestSingle.ms, precision) : "—"}
          </p>
        </div>
        <div className="rounded-md border border-border-subtle bg-canvas px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-fg-muted">
            {t.analytics.pbTotalDrop}
          </p>
          <p className="font-mono tabular-nums text-sm font-semibold text-fg-primary mt-0.5">
            {totalDropMs > 0 ? `-${formatTimeMs(totalDropMs, precision)}s` : "—"}
          </p>
        </div>
        <div className="rounded-md border border-border-subtle bg-canvas px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-fg-muted">
            {t.analytics.pbMilestones}
          </p>
          <p className="font-mono tabular-nums text-sm font-semibold text-fg-primary mt-0.5">
            {data.single.length}
          </p>
        </div>
      </div>

      <p className="text-[11px] text-fg-muted">{t.analytics.pbHint}</p>

      <div className="h-[300px] sm:h-[330px] w-full rounded-md border border-border-subtle bg-canvas p-2">
        <EChartCanvas option={option} />
      </div>
    </div>
  );
}
