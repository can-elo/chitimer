import { describe, expect, it } from "vitest";
import { parseManualTimeInput } from "@/domain/solves/manual-parser";

describe("manual time parser", () => {
  it("parses decimal seconds and leading dot values", () => {
    expect(parseManualTimeInput("12.34")).toEqual({ timeMs: 12340, penalty: "OK" });
    expect(parseManualTimeInput("12.345")).toEqual({ timeMs: 12345, penalty: "OK" });
    expect(parseManualTimeInput(".85")).toEqual({ timeMs: 850, penalty: "OK" });
    expect(parseManualTimeInput("12,34")).toEqual({ timeMs: 12340, penalty: "OK" });
  });

  it("parses mm:ss and hh:mm:ss formats", () => {
    expect(parseManualTimeInput("1:05.43")).toEqual({ timeMs: 65430, penalty: "OK" });
    expect(parseManualTimeInput("1:05.432")).toEqual({ timeMs: 65432, penalty: "OK" });
    expect(parseManualTimeInput("2:30")).toEqual({ timeMs: 150000, penalty: "OK" });
    expect(parseManualTimeInput("1:02:03.45")).toEqual({
      timeMs: 3723450,
      penalty: "OK",
    });
  });

  it("parses csTimer-style rapid pure digits", () => {
    expect(parseManualTimeInput("85")).toEqual({ timeMs: 850, penalty: "OK" });
    expect(parseManualTimeInput("543")).toEqual({ timeMs: 5430, penalty: "OK" });
    expect(parseManualTimeInput("1234")).toEqual({ timeMs: 12340, penalty: "OK" });
    expect(parseManualTimeInput("10543")).toEqual({ timeMs: 65430, penalty: "OK" });
  });

  it("parses +2 suffix and DNF, rejecting invalid inputs", () => {
    expect(parseManualTimeInput("12.34+")).toEqual({ timeMs: 12340, penalty: "+2" });
    expect(parseManualTimeInput("1234+")).toEqual({ timeMs: 12340, penalty: "+2" });
    expect(parseManualTimeInput("DNF")).toEqual({ timeMs: 0, penalty: "DNF" });
    expect(parseManualTimeInput("dnf")).toEqual({ timeMs: 0, penalty: "DNF" });

    expect(parseManualTimeInput("")).toBeNull();
    expect(parseManualTimeInput("0")).toBeNull();
    expect(parseManualTimeInput("1:75.00")).toBeNull();
    expect(parseManualTimeInput("abc")).toBeNull();
  });
});
