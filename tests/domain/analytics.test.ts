import { describe, expect, it } from "vitest";
import {
  buildConsistencyAnalytics,
  buildPbEvolution,
  buildTimeSeriesAnalytics,
  computeSubXMetrics,
  formatSubXLabel,
  getSubXTargetsForEvent,
  parseSubXTargetInput,
} from "@/domain/analytics/analytics";
import type { Penalty, Solve } from "@/domain/solves/types";

function makeSolves(items: Array<[number, Penalty?]>): Solve[] {
  return items.map(([timeMs, penalty = "OK"], idx) => ({
    id: `s-${idx + 1}`,
    sessionId: "sess-1",
    eventId: "333",
    timeMs,
    penalty,
    scramble: "R U R' U'",
    inputMethod: "keyboard",
    createdAt: 1700000000000 + idx * 10000,
    updatedAt: 1700000000000 + idx * 10000,
  }));
}

describe("analytics domain engine", () => {
  it("computes scatter points, rolling ao5, and downward regression trend", () => {
    const solves = makeSolves([
      [15000],
      [14000],
      [13000],
      [12000],
      [11000],
      [10000],
      [12000, "DNF"],
    ]);

    const ts = buildTimeSeriesAnalytics(solves);
    expect(ts.totalCount).toBe(7);
    expect(ts.validCount).toBe(6);
    expect(ts.dnfCount).toBe(1);
    expect(ts.scatter).toHaveLength(6);
    expect(ts.ao5).toHaveLength(3); // indices 5, 6, 7
    expect(ts.regression).not.toBeNull();
    expect(ts.regression!.slopeMsPerSolve).toBeLessThan(0);
    expect(ts.regression!.totalDeltaMs).toBe(-5000);
  });

  it("tracks PB single and PB ao5 evolution milestones accurately", () => {
    const solves = makeSolves([
      [14000],
      [15000],
      [12000],
      [13000],
      [11000],
      [11500],
      [9800],
    ]);

    const pb = buildPbEvolution(solves);
    expect(pb.single.map((m) => [m.index, m.ms])).toEqual([
      [1, 14000],
      [3, 12000],
      [5, 11000],
      [7, 9800],
    ]);
    expect(pb.single[1]?.improvementMs).toBe(2000);
    expect(pb.ao5.length).toBeGreaterThanOrEqual(2);
    expect(pb.ao5[pb.ao5.length - 1]!.ms).toBeLessThan(pb.ao5[0]!.ms);
  });

  it("computes consistency metrics (stdDev, median, CV%, histogram bins)", () => {
    const solves = makeSolves([
      [10000],
      [10200],
      [10400],
      [10600],
      [10800],
    ]);

    const cons = buildConsistencyAnalytics(solves);
    expect(cons.validCount).toBe(5);
    expect(cons.meanMs).toBe(10400);
    expect(cons.medianMs).toBe(10400);
    expect(cons.stdDevMs).toBeGreaterThan(300);
    expect(cons.stdDevMs).toBeLessThan(330);
    expect(cons.grade).toBe("high");
    const totalInBins = cons.bins.reduce((acc, b) => acc + b.count, 0);
    expect(totalInBins).toBe(5);
  });

  it("computes sub-X percentages, current streak, and best streak", () => {
    const solves = makeSolves([
      [9500],
      [9800],
      [11200],
      [9900],
      [9400],
      [9100],
    ]);

    const metrics = computeSubXMetrics(solves, [10, 12]);
    expect(metrics).toHaveLength(2);

    const sub10 = metrics[0]!;
    expect(sub10.targetSec).toBe(10);
    expect(sub10.count).toBe(5);
    expect(sub10.percentage).toBe(83.3);
    expect(sub10.currentStreak).toBe(3);
    expect(sub10.bestStreak).toBe(3);

    const sub12 = metrics[1]!;
    expect(sub12.count).toBe(6);
    expect(sub12.percentage).toBe(100);
    expect(sub12.bestStreak).toBe(6);
  });

  it("parses custom sub-X targets (seconds, mm:ss, sub- prefix) and isolates defaults per event", () => {
    expect(parseSubXTargetInput("15")).toBe(15);
    expect(parseSubXTargetInput("9,5")).toBe(9.5);
    expect(parseSubXTargetInput("sub-12.5")).toBe(12.5);
    expect(parseSubXTargetInput("15s")).toBe(15);
    expect(parseSubXTargetInput("1:30")).toBe(90);
    expect(parseSubXTargetInput("sub-1:05.5")).toBe(65.5);
    expect(parseSubXTargetInput("0")).toBeNull();
    expect(parseSubXTargetInput("1:70")).toBeNull();
    expect(parseSubXTargetInput("abc")).toBeNull();

    expect(formatSubXLabel(9.5)).toBe("sub-9.5");
    expect(formatSubXLabel(60)).toBe("sub-1:00");
    expect(formatSubXLabel(90)).toBe("sub-1:30");

    const customMap = { "333": [9, 11] };
    expect(getSubXTargetsForEvent(customMap, "333")).toEqual([9, 11]);
    expect(getSubXTargetsForEvent(customMap, "222")).toEqual([2, 3, 4, 5, 7]);
  });
});
