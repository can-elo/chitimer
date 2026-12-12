"use client";

import * as React from "react";
import type { TimerPhase } from "@/domain/timer/types";
import type { TimerFontWeight } from "@/domain/themes/presets";
import { cn } from "@/lib/cn";

interface TimerDisplayProps {
  /** Direct DOM ref updated at 60fps during running phase to avoid React re-renders. */
  digitRef: React.RefObject<HTMLSpanElement | null>;
  phase: TimerPhase;
  staticText: string;
  /** Percentage scale 0..200 (100 = default ~6.5rem). */
  scalePercent: number;
  fontWeight: TimerFontWeight;
  isInspectionWarning: boolean;
  isInspectionPlusTwo: boolean;
  hideWhileSolving: boolean;
  hiddenLabel: string;
}

function computeTimerFontSize(scalePercent: number): string {
  const clamped = Math.min(200, Math.max(0, scalePercent));
  const rem =
    clamped <= 100
      ? 2.25 + (clamped / 100) * 4.25 // 0% -> 2.25rem, 100% -> 6.5rem
      : 6.5 + ((clamped - 100) / 100) * 5.0; // 100% -> 6.5rem, 200% -> 11.5rem
  return `min(${rem.toFixed(2)}rem, 24vw)`;
}

export const TimerDisplay = React.memo(function TimerDisplay({
  digitRef,
  phase,
  staticText,
  scalePercent,
  fontWeight,
  isInspectionWarning,
  isInspectionPlusTwo,
  hideWhileSolving,
  hiddenLabel,
}: TimerDisplayProps) {
  const colorClass = (() => {
    if (phase === "holding" || phase === "inspecting_holding") {
      return "text-[var(--timer-holding)]";
    }
    if (phase === "ready" || phase === "inspecting_ready") {
      return "text-[var(--timer-ready)]";
    }
    if (phase === "inspecting") {
      if (isInspectionPlusTwo) return "text-[var(--timer-danger)]";
      if (isInspectionWarning) return "text-[var(--timer-warn)]";
      return "text-[var(--timer-idle)]";
    }
    return "text-[var(--timer-idle)]";
  })();

  const isRunningHidden = phase === "running" && hideWhileSolving;

  return (
    <div className="flex items-center justify-center select-none pointer-events-none">
      <span
        ref={digitRef}
        style={
          isRunningHidden
            ? undefined
            : {
                fontSize: computeTimerFontSize(scalePercent),
                fontWeight,
              }
        }
        className={cn(
          "font-mono tabular-nums tracking-tight transition-colors duration-75 leading-none",
          isRunningHidden &&
            "text-3xl sm:text-5xl text-fg-secondary tracking-normal font-medium",
          colorClass
        )}
      >
        {isRunningHidden ? hiddenLabel : staticText}
      </span>
    </div>
  );
});
