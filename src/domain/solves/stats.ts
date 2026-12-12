import { getEffectiveTimeMs } from "./formatting";
import type { SessionStatsSummary, Solve, StatValue } from "./types";

type SolveMetricInput = Pick<Solve, "timeMs" | "penalty">;

/**
 * Compares two StatValues for "best" (lower is better; any numeric time beats DNF).
 */
export function isBetterStat(candidate: StatValue, currentBest: StatValue): boolean {
  if (candidate === null) return false;
  if (currentBest === null) return true;
  if (candidate.kind === "dnf") return false;
  if (currentBest.kind === "dnf") return true;
  return candidate.ms < currentBest.ms;
}

/**
 * Computes WCA Mean of N (e.g. mo3) over an exact window of length `n`.
 * Any DNF inside the window yields DNF.
 */
export function computeMeanOfN(window: readonly SolveMetricInput[]): StatValue {
  if (window.length === 0) return null;

  let sum = 0;
  for (const solve of window) {
    const effective = getEffectiveTimeMs(solve);
    if (effective === null) {
      return { kind: "dnf" };
    }
    sum += effective;
  }

  return { kind: "time", ms: Math.round(sum / window.length) };
}

/**
 * Computes WCA Trimmed Average of N (ao5, ao12, ao100, etc.).
 * Trim count per side is ceil(n * 0.05):
 *   - ao5   -> trim 1 best & 1 worst (up to 1 DNF allowed)
 *   - ao12  -> trim 1 best & 1 worst (up to 1 DNF allowed)
 *   - ao100 -> trim 5 best & 5 worst (up to 5 DNFs allowed)
 */
export function computeTrimmedAverageOfN(
  window: readonly SolveMetricInput[]
): StatValue {
  const n = window.length;
  if (n < 3) return null;

  const trim = Math.ceil(n * 0.05);
  const validTimes: number[] = [];
  let dnfCount = 0;

  for (const solve of window) {
    const effective = getEffectiveTimeMs(solve);
    if (effective === null) {
      dnfCount += 1;
    } else {
      validTimes.push(effective);
    }
  }

  if (dnfCount > trim) {
    return { kind: "dnf" };
  }

  validTimes.sort((a, b) => a - b);

  // Drop `trim` fastest and `(trim - dnfCount)` slowest valid solves
  // (the `dnfCount` DNFs already occupy the slowest trimmed slots).
  const startIndex = trim;
  const endIndex = validTimes.length - (trim - dnfCount);
  const counted = endIndex - startIndex;

  if (counted <= 0) {
    return { kind: "dnf" };
  }

  let sum = 0;
  for (let i = startIndex; i < endIndex; i += 1) {
    sum += validTimes[i]!;
  }

  return { kind: "time", ms: Math.round(sum / counted) };
}

function computeRollingWindowStats(
  solves: readonly SolveMetricInput[],
  windowSize: number,
  mode: "mean" | "trimmed"
): { current: StatValue; best: StatValue } {
  if (solves.length < windowSize) {
    return { current: null, best: null };
  }

  const evaluator =
    mode === "mean" ? computeMeanOfN : computeTrimmedAverageOfN;

  let current: StatValue = null;
  let best: StatValue = null;

  for (let end = windowSize; end <= solves.length; end += 1) {
    const slice = solves.slice(end - windowSize, end);
    const value = evaluator(slice);
    current = value;
    if (isBetterStat(value, best)) {
      best = value;
    }
  }

  return { current, best };
}

/**
 * Computes full session summary from solves in chronological order (oldest -> newest).
 */
export function computeSessionStats(
  chronologicalSolves: readonly SolveMetricInput[]
): SessionStatsSummary {
  const count = chronologicalSolves.length;
  let validCount = 0;
  let validSum = 0;
  let bestSingle: StatValue = null;
  let currentSingle: StatValue = null;

  for (const solve of chronologicalSolves) {
    const effective = getEffectiveTimeMs(solve);
    const singleVal: StatValue =
      effective === null ? { kind: "dnf" } : { kind: "time", ms: effective };

    currentSingle = singleVal;
    if (isBetterStat(singleVal, bestSingle)) {
      bestSingle = singleVal;
    }

    if (effective !== null) {
      validCount += 1;
      validSum += effective;
    }
  }

  const sessionMean: StatValue =
    validCount > 0
      ? { kind: "time", ms: Math.round(validSum / validCount) }
      : count > 0
        ? { kind: "dnf" }
        : null;

  const mo3 = computeRollingWindowStats(chronologicalSolves, 3, "mean");
  const ao5 = computeRollingWindowStats(chronologicalSolves, 5, "trimmed");
  const ao12 = computeRollingWindowStats(chronologicalSolves, 12, "trimmed");
  const ao100 = computeRollingWindowStats(chronologicalSolves, 100, "trimmed");

  return {
    count,
    validCount,
    currentSingle,
    bestSingle,
    currentMo3: mo3.current,
    bestMo3: mo3.best,
    currentAo5: ao5.current,
    bestAo5: ao5.best,
    currentAo12: ao12.current,
    bestAo12: ao12.best,
    currentAo100: ao100.current,
    bestAo100: ao100.best,
    sessionMean,
  };
}

export interface SolveTableRow {
  index: number;
  solve: Solve;
  mo3: StatValue;
  ao5: StatValue;
  ao12: StatValue;
  ao100: StatValue;
  isBestSingle: boolean;
  isBestMo3: boolean;
  isBestAo5: boolean;
  isBestAo12: boolean;
  isBestAo100: boolean;
}

/**
 * Computes per-solve rolling mo3 / ao5 / ao12 / ao100 rows in chronological order
 * along with PB markers for table rendering.
 */
export function computeSolveTableRows(
  chronologicalSolves: readonly Solve[]
): SolveTableRow[] {
  const n = chronologicalSolves.length;
  if (n === 0) return [];

  let bestSingle: StatValue = null;
  let bestMo3: StatValue = null;
  let bestAo5: StatValue = null;
  let bestAo12: StatValue = null;
  let bestAo100: StatValue = null;

  let bestSingleIdx = -1;
  let bestMo3Idx = -1;
  let bestAo5Idx = -1;
  let bestAo12Idx = -1;
  let bestAo100Idx = -1;

  const rows: SolveTableRow[] = new Array(n);

  for (let i = 0; i < n; i += 1) {
    const solve = chronologicalSolves[i]!;
    const effective = getEffectiveTimeMs(solve);
    const singleVal: StatValue =
      effective === null ? { kind: "dnf" } : { kind: "time", ms: effective };

    if (singleVal.kind === "time" && isBetterStat(singleVal, bestSingle)) {
      bestSingle = singleVal;
      bestSingleIdx = i;
    }

    const mo3 =
      i >= 2 ? computeMeanOfN(chronologicalSolves.slice(i - 2, i + 1)) : null;
    if (mo3?.kind === "time" && isBetterStat(mo3, bestMo3)) {
      bestMo3 = mo3;
      bestMo3Idx = i;
    }

    const ao5 =
      i >= 4
        ? computeTrimmedAverageOfN(chronologicalSolves.slice(i - 4, i + 1))
        : null;
    if (ao5?.kind === "time" && isBetterStat(ao5, bestAo5)) {
      bestAo5 = ao5;
      bestAo5Idx = i;
    }

    const ao12 =
      i >= 11
        ? computeTrimmedAverageOfN(chronologicalSolves.slice(i - 11, i + 1))
        : null;
    if (ao12?.kind === "time" && isBetterStat(ao12, bestAo12)) {
      bestAo12 = ao12;
      bestAo12Idx = i;
    }

    const ao100 =
      i >= 99
        ? computeTrimmedAverageOfN(chronologicalSolves.slice(i - 99, i + 1))
        : null;
    if (ao100?.kind === "time" && isBetterStat(ao100, bestAo100)) {
      bestAo100 = ao100;
      bestAo100Idx = i;
    }

    rows[i] = {
      index: i + 1,
      solve,
      mo3,
      ao5,
      ao12,
      ao100,
      isBestSingle: false,
      isBestMo3: false,
      isBestAo5: false,
      isBestAo12: false,
      isBestAo100: false,
    };
  }

  if (bestSingleIdx >= 0) rows[bestSingleIdx]!.isBestSingle = true;
  if (bestMo3Idx >= 0) rows[bestMo3Idx]!.isBestMo3 = true;
  if (bestAo5Idx >= 0) rows[bestAo5Idx]!.isBestAo5 = true;
  if (bestAo12Idx >= 0) rows[bestAo12Idx]!.isBestAo12 = true;
  if (bestAo100Idx >= 0) rows[bestAo100Idx]!.isBestAo100 = true;

  return rows;
}
