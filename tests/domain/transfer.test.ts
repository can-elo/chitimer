import { describe, expect, it } from "vitest";
import {
  mapCsTimerScrambleType,
  parseImportJson,
  serializeChiTimerExport,
  serializeCsTimerExport,
  serializeSessionCsv,
} from "@/domain/transfer/import-export";
import type { Session, Solve } from "@/domain/solves/types";

describe("import/export codecs", () => {
  it("maps csTimer scramble types to WCA event IDs", () => {
    expect(mapCsTimerScrambleType("333")).toBe("333");
    expect(mapCsTimerScrambleType("222so")).toBe("222");
    expect(mapCsTimerScrambleType("444wca")).toBe("444");
    expect(mapCsTimerScrambleType("clkwca")).toBe("clock");
    expect(mapCsTimerScrambleType("mgmp")).toBe("minx");
    expect(mapCsTimerScrambleType("sqrs")).toBe("sq1");
    expect(mapCsTimerScrambleType("333ni")).toBe("333bf");
    expect(mapCsTimerScrambleType("unknown-type")).toBe("333");
  });

  it("imports csTimer JSON format with penalties, comments, and session metadata", () => {
    const csTimerJson = JSON.stringify({
      session1: [
        [[0, 10250], "R U R' U'", "PLL skip", 1700000000],
        [[2000, 11400], "F R U' R' F'", "", 1700000060],
        [[-1, 13000], "D2 L2", "pop", 1700000120],
      ],
      session2: [[[0, 2450], "R U2 F'", "", 1700000200]],
      properties: {
        sessionData: JSON.stringify({
          "1": { name: "3x3 Main", opt: { scrType: "333" }, rank: 1 },
          "2": { name: "2x2 Practice", opt: { scrType: "222so" }, rank: 2 },
        }),
      },
    });

    const parsed = parseImportJson(csTimerJson);
    expect(parsed.format).toBe("cstimer");
    expect(parsed.totalSolves).toBe(4);
    expect(parsed.bundles).toHaveLength(2);

    const s1 = parsed.bundles[0]!;
    expect(s1.session.name).toBe("3x3 Main");
    expect(s1.session.eventId).toBe("333");
    expect(s1.solves[0]?.timeMs).toBe(10250);
    expect(s1.solves[0]?.penalty).toBe("OK");
    expect(s1.solves[0]?.comment).toBe("PLL skip");
    expect(s1.solves[0]?.createdAt).toBe(1700000000000);
    expect(s1.solves[1]?.penalty).toBe("+2");
    expect(s1.solves[2]?.penalty).toBe("DNF");

    const s2 = parsed.bundles[1]!;
    expect(s2.session.name).toBe("2x2 Practice");
    expect(s2.session.eventId).toBe("222");
  });

  it("roundtrips ChiTimer native export and csTimer export cleanly", () => {
    const sessions: Session[] = [
      {
        id: "s-1",
        name: "3x3 Comp",
        eventId: "333",
        createdAt: 1700000000000,
        updatedAt: 1700000000000,
        order: 0,
      },
    ];
    const solves: Solve[] = [
      {
        id: "v-1",
        sessionId: "s-1",
        eventId: "333",
        timeMs: 9840,
        penalty: "OK",
        scramble: "R U R' U'",
        comment: "nice",
        inputMethod: "keyboard",
        createdAt: 1700000000000,
        updatedAt: 1700000000000,
      },
      {
        id: "v-2",
        sessionId: "s-1",
        eventId: "333",
        timeMs: 11200,
        penalty: "+2",
        scramble: "F2 U' L",
        inputMethod: "manual",
        createdAt: 1700000060000,
        updatedAt: 1700000060000,
      },
    ];

    const nativeJson = serializeChiTimerExport(sessions, solves);
    const nativeParsed = parseImportJson(nativeJson);
    expect(nativeParsed.format).toBe("chitimer");
    expect(nativeParsed.totalSolves).toBe(2);
    expect(nativeParsed.bundles[0]?.solves[0]?.comment).toBe("nice");

    const csJson = serializeCsTimerExport(sessions, solves);
    const csParsed = parseImportJson(csJson);
    expect(csParsed.format).toBe("cstimer");
    expect(csParsed.totalSolves).toBe(2);
    expect(csParsed.bundles[0]?.solves[1]?.penalty).toBe("+2");

    const csv = serializeSessionCsv(solves, 2);
    expect(csv).toContain("No.,Time,RawMs,Penalty,Scramble,Comment,Date");
    expect(csv).toContain("1,9.84,9840,OK,R U R' U',nice,");
    expect(csv).toContain("2,13.20+,11200,+2,F2 U' L,,");
  });
});
