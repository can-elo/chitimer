"use client";

import * as React from "react";
import type { ECBasicOption } from "echarts/types/dist/shared";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import type { TimeSeriesAnalytics } from "@/domain/analytics/analytics";
import { formatTimeMs } from "@/domain/solves/formatting";
import type { DisplayPrecision } from "@/domain/solves/types";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { EChartCanvas, getChartPalette } from "./echart-canvas";

interface TrendScatterChartProps {
  data: TimeSeriesAnalytics;
  precision: DisplayPrecision;
  theme: "dark" | "light";
}

export function TrendScatterChart({
  data,
  precision,
  theme,
}: TrendScatterChartProps) {
  const t = useTranslation();
  const [showAo5, setShowAo5] = React.useState(true);
  const [showAo12, setShowAo12] = React.useState(true);
  const [showAo100, setShowAo100] = React.useState(true);
  const [showLinear, setShowLinear] = React.useState(true);

  const palette = getChartPalette(theme);

  const option = React.useMemo<ECBasicOption>(() => {
    const scatterPoints = data.scatter.map((p) => [p.index, p.ms / 1000]);
    const ao5Points = data.ao5
      .filter((p) => p.ms !== null)
      .map((p) => [p.index, p.ms! / 1000]);
    const ao12Points = data.ao12
      .filter((p) => p.ms !== null)
      .map((p) => [p.index, p.ms! / 1000]);
    const ao100Points = data.ao100
      .filter((p) => p.ms !== null)
      .map((p) => [p.index, p.ms! / 1000]);

    const series: unknown[] = [
      {
        name: t.analytics.seriesSolves,
        type: "scatter",
        large: true,
        largeThreshold: 600,
        symbolSize: data.validCount > 500 ? 4 : 6,
        itemStyle: { color: palette.scatterDot },
        data: scatterPoints,
      },
    ];

    if (showAo5 && ao5Points.length > 0) {
      series.push({
        name: t.analytics.seriesAo5,
        type: "line",
        showSymbol: false,
        smooth: 0.15,
        lineStyle: { width: 1.75, color: "#3b82f6" },
        itemStyle: { color: "#3b82f6" },
        data: ao5Points,
      });
    }

    if (showAo12 && ao12Points.length > 0) {
      series.push({
        name: t.analytics.seriesAo12,
        type: "line",
        showSymbol: false,
        smooth: 0.2,
        lineStyle: { width: 2, color: "#f59e0b" },
        itemStyle: { color: "#f59e0b" },
        data: ao12Points,
      });
    }

    if (showAo100 && ao100Points.length > 0) {
      series.push({
        name: t.analytics.seriesAo100,
        type: "line",
        showSymbol: false,
        smooth: 0.25,
        lineStyle: { width: 2.25, color: "#a855f7" },
        itemStyle: { color: "#a855f7" },
        data: ao100Points,
      });
    }

    if (showLinear && data.regression) {
      series.push({
        name: t.analytics.seriesTrend,
        type: "line",
        showSymbol: false,
        lineStyle: {
          width: 1.5,
          type: "dashed",
          color:
            data.regression.totalDeltaMs < -150
              ? "#22c55e"
              : data.regression.totalDeltaMs > 150
                ? "#ef4444"
                : palette.textSecondary,
        },
        itemStyle: { color: palette.textSecondary },
        data: data.regression.points.map(([x, ms]) => [x, ms / 1000]),
      });
    }

    return {
      animation: false,
      grid: { top: 18, right: 20, bottom: 52, left: 52 },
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
        max: Math.max(2, data.totalCount),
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
          formatter: (val: number) =>
            formatTimeMs(Math.round(val * 1000), 2),
        },
      },
      dataZoom: [
        { type: "inside", xAxisIndex: 0 },
        {
          type: "slider",
          xAxisIndex: 0,
          height: 18,
          bottom: 8,
          borderColor: palette.borderSubtle,
          backgroundColor: palette.surface,
          fillerColor: "rgba(161, 161, 170, 0.14)",
          handleStyle: { color: palette.textSecondary, borderColor: palette.borderSubtle },
          textStyle: { color: palette.textMuted, fontSize: 10 },
        },
      ],
      series,
    };
  }, [
    data,
    palette,
    precision,
    showAo100,
    showAo12,
    showAo5,
    showLinear,
    t.analytics.seriesAo100,
    t.analytics.seriesAo12,
    t.analytics.seriesAo5,
    t.analytics.seriesSolves,
    t.analytics.seriesTrend,
  ]);

  const deltaMs = data.regression?.totalDeltaMs ?? 0;
  const trendState =
    deltaMs < -150 ? "improving" : deltaMs > 150 ? "slowing" : "steady";

  const toggles = [
    {
      label: t.analytics.seriesAo5,
      active: showAo5,
      onToggle: () => setShowAo5((v) => !v),
      dot: "#3b82f6",
      disabled: data.ao5.length === 0,
    },
    {
      label: t.analytics.seriesAo12,
      active: showAo12,
      onToggle: () => setShowAo12((v) => !v),
      dot: "#f59e0b",
      disabled: data.ao12.length === 0,
    },
    {
      label: t.analytics.seriesAo100,
      active: showAo100,
      onToggle: () => setShowAo100((v) => !v),
      dot: "#a855f7",
      disabled: data.ao100.length === 0,
    },
    {
      label: t.analytics.seriesTrend,
      active: showLinear,
      onToggle: () => setShowLinear((v) => !v),
      dot: "#22c55e",
      disabled: !data.regression,
    },
  ];

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Didactic Insight Header + Series Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          {trendState === "improving" ? (
            <span className="inline-flex items-center gap-1 rounded border border-[var(--timer-ready)]/30 bg-[var(--timer-ready)]/10 px-2 py-0.5 font-medium text-[var(--timer-ready)]">
              <TrendingDown className="h-3.5 w-3.5" />
              {t.analytics.trendImproving} (
              -{formatTimeMs(Math.abs(deltaMs), precision)}s)
            </span>
          ) : trendState === "slowing" ? (
            <span className="inline-flex items-center gap-1 rounded border border-[var(--timer-warn)]/30 bg-[var(--timer-warn)]/10 px-2 py-0.5 font-medium text-[var(--timer-warn)]">
              <TrendingUp className="h-3.5 w-3.5" />
              {t.analytics.trendSlowing} (+
              {formatTimeMs(Math.abs(deltaMs), precision)}s)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-0.5 font-medium text-fg-secondary">
              <Minus className="h-3.5 w-3.5" />
              {t.analytics.trendSteady}
            </span>
          )}
          <span className="text-[11px] text-fg-muted hidden md:inline">
            {t.analytics.trendHint}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {toggles.map((item) => (
            <button
              key={item.label}
              type="button"
              disabled={item.disabled}
              onClick={item.onToggle}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-mono transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed",
                item.active && !item.disabled
                  ? "border-border-strong bg-elevated text-fg-primary"
                  : "border-border-subtle bg-canvas text-fg-muted hover:text-fg-secondary"
              )}
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: item.dot }}
              />
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Canvas Chart */}
      <div className="h-[340px] sm:h-[380px] w-full rounded-md border border-border-subtle bg-canvas p-2">
        <EChartCanvas option={option} />
      </div>
    </div>
  );
}
