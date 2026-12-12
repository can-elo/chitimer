"use client";

import * as React from "react";
import type { ECBasicOption } from "echarts/types/dist/shared";
import type { ConsistencyAnalytics } from "@/domain/analytics/analytics";
import { formatTimeMs } from "@/domain/solves/formatting";
import type { DisplayPrecision } from "@/domain/solves/types";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { EChartCanvas, getChartPalette } from "./echart-canvas";

interface ConsistencyChartProps {
  data: ConsistencyAnalytics;
  totalCount: number;
  plusTwoCount: number;
  dnfCount: number;
  precision: DisplayPrecision;
  theme: "dark" | "light";
}

export function ConsistencyChart({
  data,
  totalCount,
  plusTwoCount,
  dnfCount,
  precision,
  theme,
}: ConsistencyChartProps) {
  const t = useTranslation();
  const palette = getChartPalette(theme);

  const option = React.useMemo<ECBasicOption>(() => {
    const labels = data.bins.map((b) => b.label);
    const counts = data.bins.map((b) => b.count);

    return {
      animation: false,
      grid: { top: 20, right: 16, bottom: 44, left: 42 },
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
          const bin =
            typeof first?.dataIndex === "number"
              ? data.bins[first.dataIndex]
              : undefined;
          if (!bin) return "";
          return `<div><strong>${bin.label}</strong></div><div>${bin.count} ${t.analytics.histogramCount.toLowerCase()} (${bin.percentage}%)</div>`;
        },
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: palette.borderSubtle } },
        axisLabel: {
          color: palette.textMuted,
          fontSize: 10,
          rotate: labels.length > 9 ? 28 : 0,
          fontFamily: "var(--font-jetbrains-mono), monospace",
        },
      },
      yAxis: {
        type: "value",
        minInterval: 1,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: {
          color: palette.textMuted,
          fontSize: 10,
          fontFamily: "var(--font-jetbrains-mono), monospace",
        },
      },
      series: [
        {
          name: t.analytics.histogramCount,
          type: "bar",
          barMaxWidth: 38,
          itemStyle: {
            color: theme === "dark" ? "#3b82f6" : "#2563eb",
            borderRadius: [3, 3, 0, 0],
          },
          data: counts,
        },
      ],
    };
  }, [data.bins, palette, t.analytics.histogramCount, theme]);

  const gradeLabel =
    data.grade === "high"
      ? t.analytics.gradeHigh
      : data.grade === "moderate"
        ? t.analytics.gradeModerate
        : data.grade === "variable"
          ? t.analytics.gradeVariable
          : "—";

  const penaltyRate =
    totalCount > 0
      ? Math.round(((plusTwoCount + dnfCount) / totalCount) * 1000) / 10
      : 0;

  return (
    <div className="flex flex-col h-full gap-3">
      {/* 4 Consistency KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-md border border-border-subtle bg-canvas px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-fg-muted">
            {t.analytics.metricStdDev}
          </p>
          <p className="font-mono tabular-nums text-sm font-semibold text-fg-primary mt-0.5">
            {data.stdDevMs !== null
              ? `±${formatTimeMs(data.stdDevMs, precision)}s`
              : "—"}
          </p>
        </div>

        <div className="rounded-md border border-border-subtle bg-canvas px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-fg-muted">
            {t.analytics.metricMedianIqr}
          </p>
          <p className="font-mono tabular-nums text-sm font-semibold text-fg-primary mt-0.5">
            {data.medianMs !== null
              ? formatTimeMs(data.medianMs, precision)
              : "—"}
            {data.iqrMs !== null && (
              <span className="text-[11px] font-normal text-fg-muted">
                {" "}
                · {formatTimeMs(data.iqrMs, precision)}s
              </span>
            )}
          </p>
        </div>

        <div className="rounded-md border border-border-subtle bg-canvas px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-fg-muted">
            {t.analytics.metricCv}
          </p>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="font-mono tabular-nums text-sm font-semibold text-fg-primary">
              {data.cvPercent !== null ? `${data.cvPercent}%` : "—"}
            </span>
            {data.grade && (
              <span
                className={cn(
                  "text-[10px] font-medium truncate",
                  data.grade === "high"
                    ? "text-[var(--timer-ready)]"
                    : data.grade === "moderate"
                      ? "text-fg-secondary"
                      : "text-[var(--timer-warn)]"
                )}
              >
                {gradeLabel}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-md border border-border-subtle bg-canvas px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-fg-muted">
            {t.analytics.metricPenalties}
          </p>
          <p className="font-mono tabular-nums text-sm font-semibold text-fg-primary mt-0.5">
            {penaltyRate}%{" "}
            <span className="text-[11px] font-normal text-fg-muted">
              ({plusTwoCount} / {dnfCount})
            </span>
          </p>
        </div>
      </div>

      <p className="text-[11px] text-fg-muted">{t.analytics.consistencyHint}</p>

      <div className="h-[290px] sm:h-[320px] w-full rounded-md border border-border-subtle bg-canvas p-2">
        <EChartCanvas option={option} />
      </div>
    </div>
  );
}
