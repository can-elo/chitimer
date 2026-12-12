import type { DisplayPrecision, Penalty, Solve, StatValue } from "./types";

export const PLUS_TWO_MS = 2000;

/**
 * Returns the effective time in integer ms (with +2 applied), or null if DNF.
 */
export function getEffectiveTimeMs(
  solve: Pick<Solve, "timeMs" | "penalty">
): number | null {
  if (solve.penalty === "DNF") {
    return null;
  }
  const base = Math.max(0, Math.floor(solve.timeMs));
  return solve.penalty === "+2" ? base + PLUS_TWO_MS : base;
}

/**
 * Formats an integer millisecond duration using WCA truncation semantics.
 * Examples (precision=2): 945 -> "0.94", 12349 -> "12.34", 65432 -> "1:05.43"
 * Examples (precision=3): 12349 -> "12.349", 65432 -> "1:05.432"
 */
export function formatTimeMs(
  ms: number,
  precision: DisplayPrecision = 2
): string {
  const safeMs = Math.max(0, Math.floor(ms));
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const fraction =
    precision === 3
      ? String(safeMs % 1000).padStart(3, "0")
      : String(Math.floor((safeMs % 1000) / 10)).padStart(2, "0");

  if (hours > 0) {
    const mm = String(minutes).padStart(2, "0");
    const ss = String(seconds).padStart(2, "0");
    return `${hours}:${mm}:${ss}.${fraction}`;
  }

  if (minutes > 0) {
    const ss = String(seconds).padStart(2, "0");
    return `${minutes}:${ss}.${fraction}`;
  }

  return `${seconds}.${fraction}`;
}

export function formatSolveTime(
  solve: Pick<Solve, "timeMs" | "penalty">,
  precision: DisplayPrecision = 2
): string {
  if (solve.penalty === "DNF") {
    return "DNF";
  }
  const effectiveMs = getEffectiveTimeMs(solve);
  if (effectiveMs === null) {
    return "DNF";
  }
  const formatted = formatTimeMs(effectiveMs, precision);
  return solve.penalty === "+2" ? `${formatted}+` : formatted;
}

export function formatStatValue(
  stat: StatValue,
  precision: DisplayPrecision = 2
): string {
  if (stat === null) {
    return "—";
  }
  if (stat.kind === "dnf") {
    return "DNF";
  }
  return formatTimeMs(stat.ms, precision);
}

export function togglePenalty(current: Penalty, target: "+2" | "DNF"): Penalty {
  return current === target ? "OK" : target;
}
