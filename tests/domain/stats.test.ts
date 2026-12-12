import { describe, expect, it } from "vitest";
import {
  computeMeanOfN,
  computeSessionStats,
  computeSolveTableRows,
  computeTrimmedAverageOfN,
} from "@/domain/solves/stats";
import type { Penalty, Solve } from "@/domain/solves/types";

const s = (timeMs: number, penalty: Penalty = "OK") => ({ timeMs, penalty });

describe("WCA stats engine", () => {
  it("computes mo3 and yields DNF if any solve is DNF", () => {
    expect(computeMeanOfN([s(10000), s(11000), s(12000)])).toEqual({
      kind: "time",
      ms: 11000,
    });
    expect(computeMeanOfN([s(10000), s(11000, "+2"), s(12000)])).toEqual({
      kind: "time",
      ms: 11667,
    });
    expect(computeMeanOfN([s(10000), s(11000, "DNF"), s(12000)])).toEqual({
      kind: "dnf",
    });
  });

  it("computes ao5 trimming 1 best and 1 worst, allowing at most 1 DNF", () => {
    // Sorted: 8000 (drop), 9000, 10000, 11000, 15000 (drop) -> mean = 10000
    expect(
      computeTrimmedAverageOfN([s(10000), s(8000), s(15000), s(9000), s(11000)])
    ).toEqual({ kind: "time", ms: 10000 });

    // With 1 DNF: 8000 (drop), 9000, 10000, 11000, DNF (drop) -> mean = 10000
    expect(
      computeTrimmedAverageOfN([
        s(10000),
        s(8000),
        s(12000, "DNF"),
        s(9000),
        s(11000),
      ])
    ).toEqual({ kind: "time", ms: 10000 });

    // With 2 DNFs: DNF
    expect(
      computeTrimmedAverageOfN([
        s(10000),
        s(8000, "DNF"),
        s(12000, "DNF"),
        s(9000),
        s(11000),
      ])
    ).toEqual({ kind: "dnf" });
  });

  it("computes ao100 trimming 5 best and 5 worst (up to 5 DNFs allowed)", () => {
    const solves = Array.from({ length: 100 }, (_, i) => s((i + 1) * 100));
    // 5 fastest (100..500) and 5 slowest (9600..10000) trimmed -> remaining 600..9500 -> mean = 5050
    expect(computeTrimmedAverageOfN(solves)).toEqual({ kind: "time", ms: 5050 });

    // 5 DNFs -> still valid!
    const with5Dnfs = solves.map((item, idx) =>
      idx < 5 ? s(item.timeMs, "DNF") : item
    );
    expect(computeTrimmedAverageOfN(with5Dnfs)?.kind).toBe("time");

    // 6 DNFs -> DNF
    const with6Dnfs = solves.map((item, idx) =>
      idx < 6 ? s(item.timeMs, "DNF") : item
    );
    expect(computeTrimmedAverageOfN(with6Dnfs)).toEqual({ kind: "dnf" });
  });

  it("computes full session stats including rolling PBs", () => {
    const solves = [
      s(12000),
      s(10000),
      s(11000),
      s(9000),
      s(10000),
      s(14000),
    ];

    const stats = computeSessionStats(solves);
    expect(stats.count).toBe(6);
    expect(stats.validCount).toBe(6);
    expect(stats.bestSingle).toEqual({ kind: "time", ms: 9000 });
    expect(stats.currentSingle).toEqual({ kind: "time", ms: 14000 });
    // First 5: [12, 10, 11, 9, 10] -> drop 9, 12 -> mean(10, 10, 11) = 10333
    // Last 5:  [10, 11, 9, 10, 14] -> drop 9, 14 -> mean(10, 10, 11) = 10333
    expect(stats.bestAo5).toEqual({ kind: "time", ms: 10333 });
    expect(stats.currentAo5).toEqual({ kind: "time", ms: 10333 });
    expect(stats.bestAo12).toBeNull();
    expect(stats.currentAo12).toBeNull();
  });

  it("computes rolling table rows with PB flags", () => {
    const times = [12000, 10000, 11000, 9000, 10000, 8500];
    const fullSolves: Solve[] = times.map((timeMs, idx) => ({
      id: `s-${idx}`,
      sessionId: "sess",
      eventId: "333",
      timeMs,
      penalty: "OK",
      scramble: "R U",
      inputMethod: "keyboard",
      createdAt: 1000 + idx * 1000,
      updatedAt: 1000 + idx * 1000,
    }));

    const rows = computeSolveTableRows(fullSolves);
    expect(rows).toHaveLength(6);
    expect(rows[0]?.mo3).toBeNull();
    expect(rows[2]?.mo3).toEqual({ kind: "time", ms: 11000 });
    expect(rows[4]?.ao5).toEqual({ kind: "time", ms: 10333 });
    expect(rows[5]?.isBestSingle).toBe(true);
    expect(rows[5]?.isBestAo5).toBe(true);
    expect(rows[5]?.ao5).toEqual({ kind: "time", ms: 9667 });
  });
});
