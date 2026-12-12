"use client";

import * as React from "react";
import { Maximize2 } from "lucide-react";
import { buildTimeSeriesAnalytics } from "@/domain/analytics/analytics";
import { formatTimeMs } from "@/domain/solves/formatting";
import { useTranslation } from "@/i18n/use-translation";
import { useSessionStore } from "@/store/use-session-store";
import { useSettingsStore } from "@/store/use-settings-store";

interface MiniTrendChartProps {
  onOpenAnalytics: () => void;
}

export function MiniTrendChart({ onOpenAnalytics }: MiniTrendChartProps) {
  const t = useTranslation();
  const precision = useSettingsStore((s) => s.precision);
  const solves = useSessionStore((s) => s.solves);

  const recent = React.useMemo(() => solves.slice(-50), [solves]);
  const analytics = React.useMemo(
    () => buildTimeSeriesAnalytics(recent),
    [recent]
  );

  if (analytics.validCount < 2) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center text-center px-3 gap-2">
        <p className="text-[11px] text-fg-muted">
          {t.analytics.miniTrendNeedMore}
        </p>
        <button
          type="button"
          onClick={onOpenAnalytics}
          className="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-1 text-[10px] font-medium text-fg-secondary hover:text-fg-primary hover:border-border-strong transition-colors cursor-pointer"
        >
          <Maximize2 className="h-3 w-3" />
          {t.analytics.openDashboard}
        </button>
      </div>
    );
  }

  const values = analytics.scatter.map((p) => p.ms);
  const minMs = Math.min(...values);
  const maxMs = Math.max(...values);
  const span = Math.max(1, maxMs - minMs);

  const width = 216;
  const height = 104;
  const padX = 8;
  const padY = 12;

  const toX = (idx: number) =>
    padX +
    ((idx - 1) / Math.max(1, analytics.totalCount - 1)) * (width - padX * 2);
  const toY = (ms: number) =>
    height - padY - ((ms - minMs) / span) * (height - padY * 2);

  const solveLine = analytics.scatter
    .map((p) => `${toX(p.index).toFixed(1)},${toY(p.ms).toFixed(1)}`)
    .join(" ");

  const ao5Line = analytics.ao5
    .filter((p) => p.ms !== null)
    .map((p) => `${toX(p.index).toFixed(1)},${toY(p.ms!).toFixed(1)}`)
    .join(" ");

  return (
    <div className="h-full w-full flex flex-col justify-between">
      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-fg-muted px-0.5">
        <span>min {formatTimeMs(minMs, precision)}</span>
        <span>max {formatTimeMs(maxMs, precision)}</span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full flex-1 select-none"
        role="img"
        aria-label="Session mini trend chart"
      >
        <polyline
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.35}
          strokeWidth={1.25}
          points={solveLine}
        />
        {ao5Line && (
          <polyline
            fill="none"
            stroke="#3b82f6"
            strokeWidth={1.75}
            strokeLinejoin="round"
            points={ao5Line}
          />
        )}
        {analytics.scatter.map((p) => (
          <circle
            key={p.solveId}
            cx={toX(p.index)}
            cy={toY(p.ms)}
            r={1.9}
            fill={p.ms === minMs ? "#22c55e" : "currentColor"}
            fillOpacity={p.ms === minMs ? 1 : 0.65}
          />
        ))}
      </svg>

      <div className="flex items-center justify-between pt-0.5">
        <span className="text-[10px] text-fg-muted font-mono">
          last {recent.length}
        </span>
        <button
          type="button"
          onClick={onOpenAnalytics}
          className="inline-flex items-center gap-1 text-[10px] font-medium text-fg-secondary hover:text-fg-primary transition-colors cursor-pointer"
        >
          <Maximize2 className="h-2.5 w-2.5" />
          {t.analytics.openDashboard}
        </button>
      </div>
    </div>
  );
}
