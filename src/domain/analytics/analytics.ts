import type { WcaEventId } from "@/domain/events/wca-events";
import { getEffectiveTimeMs } from "@/domain/solves/formatting";
import { computeTrimmedAverageOfN } from "@/domain/solves/stats";
import type { Solve } from "@/domain/solves/types";

export const DEFAULT_SUBX_TARGETS_BY_EVENT: Record<WcaEventId, number[]> = {
  "333": [8, 10, 12, 15, 20],
  "222": [2, 3, 4, 5, 7],
  "444": [35, 45, 60, 75, 90],
  "555": [75, 90, 120, 150, 180],
  "666": [120, 150, 180, 240, 300],
  "777": [180, 240, 300, 360, 420],
  "333oh": [12, 15, 20, 25, 30],
  "333bf": [30, 60, 90, 120, 180],
  clock: [6, 8, 10, 12, 15],
  minx: [60, 75, 90, 120, 150],
  pyram: [3, 4, 5, 7, 10],
  skewb: [3, 4, 5, 7, 10],
  sq1: [12, 15, 20, 25, 35],
  "444bf": [180, 240, 300, 420, 600],
  "555bf": [360, 480, 600, 720, 900],
};

export function getSubXTargetsForEvent(
  byEvent: Partial<Record<WcaEventId, number[]>> | undefined,
  eventId: WcaEventId
): number[] {
  const custom = byEvent?.[eventId];
  if (Array.isArray(custom) && custom.length > 0) {
    return custom;
  }
  return DEFAULT_SUBX_TARGETS_BY_EVENT[eventId];
}

/**
 * Parses a user-entered sub-X goal into seconds.
 * Accepts: "15", "9.5", "9,5", "15s", "sub-15", "sub 9.5", "1:00", "1:30.5", "sub-1:30".
 */
export function parseSubXTargetInput(raw: string): number | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^sub[\s-]*/i, "")
    .replace(/s$/i, "")
    .replace(",", ".")
    .trim();

  if (!cleaned) return null;

  if (cleaned.includes(":")) {
    const match = /^(\d+):(\d{1,2}(?:\.\d{1,2})?)$/.exec(cleaned);
    if (!match) return null;
    const minutes = Number.parseInt(match[1]!, 10);
    const seconds = Number.parseFloat(match[2]!);
    if (!Number.isFinite(seconds) || seconds >= 60) return null;
    const total = Math.round((minutes * 60 + seconds) * 100) / 100;
    return total > 0 && total <= 3600 ? total : null;
  }

  if (!/^\d*(?:\.\d{1,2})?$/.test(cleaned) || cleaned === ".") {
    return null;
  }

  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 3600) return null;
  return Math.round(parsed * 100) / 100;
}

export function formatSubXLabel(targetSec: number): string {
  if (targetSec >= 60) {
    const mins = Math.floor(targetSec / 60);
    const rem = Math.round((targetSec - mins * 60) * 100) / 100;
    const wholeRem = Math.floor(rem);
    const frac = Math.round((rem - wholeRem) * 100);
    const secStr = String(wholeRem).padStart(2, "0");
    return frac > 0
      ? `sub-${mins}:${secStr}.${String(frac).replace(/0+$/, "")}`
      : `sub-${mins}:${secStr}`;
  }
  return `sub-${targetSec}`;
}

export interface ScatterPoint {
  index: number; // 1-based solve number
  ms: number;
  penalty: Solve["penalty"];
  createdAt: number;
  solveId: string;
}

export interface TrendPoint {
  index: number;
  ms: number | null;
}

export interface LinearRegressionSummary {
  slopeMsPerSolve: number;
  startMs: number;
  endMs: number;
  totalDeltaMs: number;
  points: Array<[number, number]>;
}

export interface TimeSeriesAnalytics {
  totalCount: number;
  validCount: number;
  dnfCount: number;
  plusTwoCount: number;
  scatter: ScatterPoint[];
  ao5: TrendPoint[];
  ao12: TrendPoint[];
  ao100: TrendPoint[];
  regression: LinearRegressionSummary | null;
}

export interface PbMilestone {
  index: number;
  ms: number;
  createdAt: number;
  improvementMs: number | null;
}

export interface PbEvolutionAnalytics {
  single: PbMilestone[];
  ao5: PbMilestone[];
  ao12: PbMilestone[];
}

export interface HistogramBin {
  minMs: number;
  maxMs: number;
  label: string;
  count: number;
  percentage: number;
}

export type ConsistencyGrade = "high" | "moderate" | "variable";

export interface ConsistencyAnalytics {
  validCount: number;
  meanMs: number | null;
  medianMs: number | null;
  p25Ms: number | null;
  p75Ms: number | null;
  iqrMs: number | null;
  stdDevMs: number | null;
  cvPercent: number | null;
  grade: ConsistencyGrade | null;
  minMs: number | null;
  maxMs: number | null;
  bins: HistogramBin[];
}

export interface SubXMetric {
  targetSec: number;
  targetMs: number;
  count: number;
  validCount: number;
  percentage: number;
  currentStreak: number;
  bestStreak: number;
}

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0]!;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo]!;
  const frac = idx - lo;
  return Math.round(sorted[lo]! + (sorted[hi]! - sorted[lo]!) * frac);
}

export function buildTimeSeriesAnalytics(
  chronologicalSolves: readonly Solve[]
): TimeSeriesAnalytics {
  const scatter: ScatterPoint[] = [];
  const ao5: TrendPoint[] = [];
  const ao12: TrendPoint[] = [];
  const ao100: TrendPoint[] = [];

  let dnfCount = 0;
  let plusTwoCount = 0;

  for (let i = 0; i < chronologicalSolves.length; i += 1) {
    const solve = chronologicalSolves[i]!;
    const idx = i + 1;

    if (solve.penalty === "DNF") {
      dnfCount += 1;
    } else {
      if (solve.penalty === "+2") plusTwoCount += 1;
      const ms = getEffectiveTimeMs(solve)!;
      scatter.push({
        index: idx,
        ms,
        penalty: solve.penalty,
        createdAt: solve.createdAt,
        solveId: solve.id,
      });
    }

    if (i >= 4) {
      const val = computeTrimmedAverageOfN(chronologicalSolves.slice(i - 4, i + 1));
      ao5.push({ index: idx, ms: val?.kind === "time" ? val.ms : null });
    }
    if (i >= 11) {
      const val = computeTrimmedAverageOfN(chronologicalSolves.slice(i - 11, i + 1));
      ao12.push({ index: idx, ms: val?.kind === "time" ? val.ms : null });
    }
    if (i >= 99) {
      const val = computeTrimmedAverageOfN(chronologicalSolves.slice(i - 99, i + 1));
      ao100.push({ index: idx, ms: val?.kind === "time" ? val.ms : null });
    }
  }

  let regression: LinearRegressionSummary | null = null;
  if (scatter.length >= 2) {
    const n = scatter.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;

    for (const pt of scatter) {
      sumX += pt.index;
      sumY += pt.ms;
      sumXY += pt.index * pt.ms;
      sumXX += pt.index * pt.index;
    }

    const denom = n * sumXX - sumX * sumX;
    if (denom !== 0) {
      const slope = (n * sumXY - sumX * sumY) / denom;
      const intercept = (sumY - slope * sumX) / n;
      const firstX = scatter[0]!.index;
      const lastX = scatter[n - 1]!.index;
      const startMs = Math.max(0, Math.round(intercept + slope * firstX));
      const endMs = Math.max(0, Math.round(intercept + slope * lastX));
      regression = {
        slopeMsPerSolve: slope,
        startMs,
        endMs,
        totalDeltaMs: endMs - startMs,
        points: [
          [firstX, startMs],
          [lastX, endMs],
        ],
      };
    }
  }

  return {
    totalCount: chronologicalSolves.length,
    validCount: scatter.length,
    dnfCount,
    plusTwoCount,
    scatter,
    ao5,
    ao12,
    ao100,
    regression,
  };
}

export function buildPbEvolution(
  chronologicalSolves: readonly Solve[]
): PbEvolutionAnalytics {
  const single: PbMilestone[] = [];
  const ao5: PbMilestone[] = [];
  const ao12: PbMilestone[] = [];

  let bestSingle = Number.POSITIVE_INFINITY;
  let bestAo5 = Number.POSITIVE_INFINITY;
  let bestAo12 = Number.POSITIVE_INFINITY;

  for (let i = 0; i < chronologicalSolves.length; i += 1) {
    const solve = chronologicalSolves[i]!;
    const idx = i + 1;
    const ms = getEffectiveTimeMs(solve);

    if (ms !== null && ms < bestSingle) {
      const improvementMs =
        bestSingle === Number.POSITIVE_INFINITY ? null : bestSingle - ms;
      bestSingle = ms;
      single.push({
        index: idx,
        ms,
        createdAt: solve.createdAt,
        improvementMs,
      });
    }

    if (i >= 4) {
      const val = computeTrimmedAverageOfN(chronologicalSolves.slice(i - 4, i + 1));
      if (val?.kind === "time" && val.ms < bestAo5) {
        const improvementMs =
          bestAo5 === Number.POSITIVE_INFINITY ? null : bestAo5 - val.ms;
        bestAo5 = val.ms;
        ao5.push({
          index: idx,
          ms: val.ms,
          createdAt: solve.createdAt,
          improvementMs,
        });
      }
    }

    if (i >= 11) {
      const val = computeTrimmedAverageOfN(chronologicalSolves.slice(i - 11, i + 1));
      if (val?.kind === "time" && val.ms < bestAo12) {
        const improvementMs =
          bestAo12 === Number.POSITIVE_INFINITY ? null : bestAo12 - val.ms;
        bestAo12 = val.ms;
        ao12.push({
          index: idx,
          ms: val.ms,
          createdAt: solve.createdAt,
          improvementMs,
        });
      }
    }
  }

  return { single, ao5, ao12 };
}

const NICE_BIN_WIDTHS_MS = [
  100, 200, 250, 500, 1000, 2000, 5000, 10000, 15000, 30000, 60000,
];

function chooseBinWidthMs(rangeMs: number, sampleCount: number): number {
  if (rangeMs <= 0) return 500;
  const targetBins = Math.min(18, Math.max(5, Math.ceil(Math.sqrt(sampleCount))));
  const ideal = rangeMs / targetBins;
  for (const width of NICE_BIN_WIDTHS_MS) {
    if (width >= ideal) return width;
  }
  return Math.ceil(ideal / 10000) * 10000;
}

function formatBinEdgeSec(ms: number): string {
  const sec = ms / 1000;
  if (Number.isInteger(sec)) return `${sec}s`;
  return `${sec.toFixed(sec % 0.5 === 0 ? 1 : 2)}s`;
}

export function buildConsistencyAnalytics(
  chronologicalSolves: readonly Solve[]
): ConsistencyAnalytics {
  const valid: number[] = [];
  for (const s of chronologicalSolves) {
    const ms = getEffectiveTimeMs(s);
    if (ms !== null) valid.push(ms);
  }

  if (valid.length === 0) {
    return {
      validCount: 0,
      meanMs: null,
      medianMs: null,
      p25Ms: null,
      p75Ms: null,
      iqrMs: null,
      stdDevMs: null,
      cvPercent: null,
      grade: null,
      minMs: null,
      maxMs: null,
      bins: [],
    };
  }

  valid.sort((a, b) => a - b);
  const n = valid.length;
  const sum = valid.reduce((acc, v) => acc + v, 0);
  const meanMs = Math.round(sum / n);
  const medianMs = percentile(valid, 0.5);
  const p25Ms = percentile(valid, 0.25);
  const p75Ms = percentile(valid, 0.75);
  const iqrMs = p75Ms - p25Ms;

  let stdDevMs: number | null = null;
  let cvPercent: number | null = null;
  let grade: ConsistencyGrade | null = null;

  if (n >= 2) {
    const variance =
      valid.reduce((acc, v) => acc + (v - meanMs) ** 2, 0) / (n - 1);
    stdDevMs = Math.round(Math.sqrt(variance));
    cvPercent =
      meanMs > 0 ? Math.round((stdDevMs / meanMs) * 1000) / 10 : 0;
    grade = cvPercent < 8 ? "high" : cvPercent <= 14 ? "moderate" : "variable";
  }

  const minMs = valid[0]!;
  const maxMs = valid[n - 1]!;
  const binWidth = chooseBinWidthMs(maxMs - minMs, n);
  const startEdge = Math.floor(minMs / binWidth) * binWidth;
  const endEdge = Math.max(
    startEdge + binWidth,
    Math.ceil((maxMs + 1) / binWidth) * binWidth
  );

  const binCount = Math.min(30, Math.max(1, Math.round((endEdge - startEdge) / binWidth)));
  const counts = new Array<number>(binCount).fill(0);

  for (const ms of valid) {
    const idx = Math.min(binCount - 1, Math.floor((ms - startEdge) / binWidth));
    counts[idx] = (counts[idx] ?? 0) + 1;
  }

  const bins: HistogramBin[] = counts.map((count, idx) => {
    const bMin = startEdge + idx * binWidth;
    const bMax = bMin + binWidth;
    return {
      minMs: bMin,
      maxMs: bMax,
      label: `${formatBinEdgeSec(bMin)}–${formatBinEdgeSec(bMax)}`,
      count,
      percentage: Math.round((count / n) * 1000) / 10,
    };
  });

  return {
    validCount: n,
    meanMs,
    medianMs,
    p25Ms,
    p75Ms,
    iqrMs,
    stdDevMs,
    cvPercent,
    grade,
    minMs,
    maxMs,
    bins,
  };
}

export function computeSubXMetrics(
  chronologicalSolves: readonly Solve[],
  targetsSec: readonly number[]
): SubXMetric[] {
  const validTimes: Array<number | null> = chronologicalSolves.map((s) =>
    getEffectiveTimeMs(s)
  );
  const validCount = validTimes.filter((t) => t !== null).length;

  const sortedTargets = [...new Set(targetsSec.filter((t) => t > 0))].sort(
    (a, b) => a - b
  );

  return sortedTargets.map((targetSec) => {
    const targetMs = Math.round(targetSec * 1000);
    let count = 0;
    let runningStreak = 0;
    let bestStreak = 0;

    for (const ms of validTimes) {
      if (ms !== null && ms < targetMs) {
        count += 1;
        runningStreak += 1;
        if (runningStreak > bestStreak) {
          bestStreak = runningStreak;
        }
      } else {
        runningStreak = 0;
      }
    }

    return {
      targetSec,
      targetMs,
      count,
      validCount,
      percentage:
        validCount > 0 ? Math.round((count / validCount) * 1000) / 10 : 0,
      currentStreak: runningStreak,
      bestStreak,
    };
  });
}
