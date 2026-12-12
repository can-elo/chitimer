import { describe, expect, it } from "vitest";
import {
  formatSolveTime,
  formatStatValue,
  formatTimeMs,
  getEffectiveTimeMs,
  togglePenalty,
} from "@/domain/solves/formatting";

describe("formatting", () => {
  it("truncates milliseconds using WCA centisecond rules at precision 2", () => {
    expect(formatTimeMs(0, 2)).toBe("0.00");
    expect(formatTimeMs(949, 2)).toBe("0.94");
    expect(formatTimeMs(9999, 2)).toBe("9.99");
    expect(formatTimeMs(12349, 2)).toBe("12.34");
    expect(formatTimeMs(60000, 2)).toBe("1:00.00");
    expect(formatTimeMs(65439, 2)).toBe("1:05.43");
    expect(formatTimeMs(3661239, 2)).toBe("1:01:01.23");
  });

  it("formats full milliseconds at precision 3", () => {
    expect(formatTimeMs(949, 3)).toBe("0.949");
    expect(formatTimeMs(9999, 3)).toBe("9.999");
    expect(formatTimeMs(65007, 3)).toBe("1:05.007");
  });

  it("applies +2 and DNF correctly in getEffectiveTimeMs and formatSolveTime", () => {
    expect(getEffectiveTimeMs({ timeMs: 10500, penalty: "OK" })).toBe(10500);
    expect(getEffectiveTimeMs({ timeMs: 10500, penalty: "+2" })).toBe(12500);
    expect(getEffectiveTimeMs({ timeMs: 10500, penalty: "DNF" })).toBeNull();

    expect(formatSolveTime({ timeMs: 10549, penalty: "OK" }, 2)).toBe("10.54");
    expect(formatSolveTime({ timeMs: 10549, penalty: "+2" }, 2)).toBe("12.54+");
    expect(formatSolveTime({ timeMs: 10549, penalty: "DNF" }, 2)).toBe("DNF");
  });

  it("formats StatValue cleanly", () => {
    expect(formatStatValue(null)).toBe("—");
    expect(formatStatValue({ kind: "dnf" })).toBe("DNF");
    expect(formatStatValue({ kind: "time", ms: 8429 }, 2)).toBe("8.42");
  });

  it("toggles penalties idempotently", () => {
    expect(togglePenalty("OK", "+2")).toBe("+2");
    expect(togglePenalty("+2", "+2")).toBe("OK");
    expect(togglePenalty("+2", "DNF")).toBe("DNF");
    expect(togglePenalty("DNF", "DNF")).toBe("OK");
  });
});
