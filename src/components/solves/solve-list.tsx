"use client";

import * as React from "react";
import { MessageSquare } from "lucide-react";
import {
  formatSolveTime,
  getEffectiveTimeMs,
} from "@/domain/solves/formatting";
import type { Solve } from "@/domain/solves/types";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useSettingsStore } from "@/store/use-settings-store";

interface SolveListProps {
  solves: Solve[];
  onSelectSolve: (solve: Solve) => void;
  fontScaleMultiplier?: number;
}

export function SolveList({
  solves,
  onSelectSolve,
  fontScaleMultiplier = 1,
}: SolveListProps) {
  const t = useTranslation();
  const precision = useSettingsStore((s) => s.precision);

  const bestSingleId = React.useMemo(() => {
    let bestMs = Number.POSITIVE_INFINITY;
    let bestId: string | null = null;
    for (const solve of solves) {
      const effective = getEffectiveTimeMs(solve);
      if (effective !== null && effective < bestMs) {
        bestMs = effective;
        bestId = solve.id;
      }
    }
    return bestId;
  }, [solves]);

  if (solves.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-5 text-center">
        <p className="text-xs font-medium text-fg-secondary">
          {t.sidebar.emptyTitle}
        </p>
        <p className="mt-1 text-[11px] text-fg-muted leading-relaxed">
          {t.sidebar.emptyHint}
        </p>
      </div>
    );
  }

  // Render newest-first without mutating store array
  const reversed = [...solves].reverse();
  const timeFontPx = Math.round(12 * fontScaleMultiplier * 10) / 10;
  const idxFontPx = Math.round(11 * fontScaleMultiplier * 10) / 10;

  return (
    <div className="flex-1 overflow-y-auto px-2 py-1.5">
      <ul className="space-y-0.5">
        {reversed.map((solve, revIdx) => {
          const solveNumber = solves.length - revIdx;
          const formatted = formatSolveTime(solve, precision);
          const isPb = solve.id === bestSingleId;
          return (
            <li key={solve.id}>
              <button
                type="button"
                onClick={() => onSelectSolve(solve)}
                className={cn(
                  "w-full flex items-center justify-between rounded-md px-2.5 py-1.5 text-left transition-colors cursor-pointer",
                  "hover:bg-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-border-strong"
                )}
              >
                <span
                  style={{ fontSize: `${idxFontPx}px` }}
                  className="font-mono tabular-nums text-fg-muted w-10 shrink-0"
                >
                  #{solveNumber}
                </span>

                <span
                  style={{ fontSize: `${timeFontPx}px` }}
                  className={cn(
                    "font-mono tabular-nums font-medium flex-1 inline-flex items-center gap-1.5",
                    solve.penalty === "DNF"
                      ? "text-[var(--timer-danger)]"
                      : solve.penalty === "+2"
                        ? "text-[var(--timer-warn)]"
                        : isPb
                          ? "text-[var(--timer-ready)]"
                          : "text-fg-primary"
                  )}
                >
                  <span>{formatted}</span>
                  {isPb && (
                    <span className="rounded bg-[var(--timer-ready)]/15 px-1 py-0.5 text-[9px] font-semibold leading-none text-[var(--timer-ready)]">
                      {t.table.pbBadge}
                    </span>
                  )}
                </span>

                <div className="flex items-center gap-1.5">
                  {solve.comment && (
                    <MessageSquare className="h-3 w-3 text-fg-muted" />
                  )}
                  {solve.penalty !== "OK" && (
                    <span
                      className={cn(
                        "rounded px-1 py-0.5 font-mono text-[10px] leading-none",
                        solve.penalty === "DNF"
                          ? "bg-[var(--timer-danger)]/15 text-[var(--timer-danger)]"
                          : "bg-[var(--timer-warn)]/15 text-[var(--timer-warn)]"
                      )}
                    >
                      {solve.penalty}
                    </span>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
