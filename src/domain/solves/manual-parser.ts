import type { Penalty } from "./types";

export interface ParsedManualTime {
  timeMs: number;
  penalty: Penalty;
}

/**
 * Parses speedcubing manual time inputs (compatible with csTimer conventions):
 * - "12.34" / "12.345" / ".85"       -> decimal seconds
 * - "1:05.43" / "1:05.432" / "2:30"  -> mm:ss(.frac)
 * - "1:02:03.45"                     -> hh:mm:ss(.frac)
 * - "1234" -> 12.34s, "543" -> 5.43s, "85" -> 0.85s, "10543" -> 1:05.43
 * - Suffix "+" applies +2 penalty (e.g. "12.34+"); "dnf" -> DNF
 */
export function parseManualTimeInput(raw: string): ParsedManualTime | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^dnf$/i.test(trimmed)) {
    return { timeMs: 0, penalty: "DNF" };
  }

  let penalty: Penalty = "OK";
  let body = trimmed;
  if (body.endsWith("+")) {
    penalty = "+2";
    body = body.slice(0, -1).trim();
  }

  if (!body) return null;

  // Normalize comma decimals (e.g. "12,34" -> "12.34")
  const normalized = body.replace(",", ".");

  // Case 1: Colon-separated time (mm:ss(.ms) or hh:mm:ss(.ms))
  if (normalized.includes(":")) {
    const parts = normalized.split(":");
    if (parts.length !== 2 && parts.length !== 3) return null;

    let hours = 0;
    let minutes = 0;
    const secPart = parts[parts.length - 1]!;

    if (parts.length === 3) {
      if (!/^\d+$/.test(parts[0]!) || !/^\d{1,2}$/.test(parts[1]!)) return null;
      hours = Number.parseInt(parts[0]!, 10);
      minutes = Number.parseInt(parts[1]!, 10);
    } else {
      if (!/^\d+$/.test(parts[0]!)) return null;
      minutes = Number.parseInt(parts[0]!, 10);
    }

    if (minutes >= 60 && parts.length === 3) return null;

    const secMatch = /^(\d{1,2})(?:\.(\d{1,3}))?$/.exec(secPart);
    if (!secMatch) return null;

    const seconds = Number.parseInt(secMatch[1]!, 10);
    if (seconds >= 60) return null;

    const fracStr = (secMatch[2] ?? "").padEnd(3, "0");
    const ms = Number.parseInt(fracStr, 10);

    const totalMs = ((hours * 60 + minutes) * 60 + seconds) * 1000 + ms;
    if (totalMs <= 0) return null;
    return { timeMs: totalMs, penalty };
  }

  // Case 2: Decimal seconds (e.g. "12.34", "0.85", ".85", "12.345")
  if (normalized.includes(".")) {
    const decMatch = /^(\d*)\.(\d{1,3})$/.exec(normalized);
    if (!decMatch) return null;
    const wholeSeconds = decMatch[1] ? Number.parseInt(decMatch[1], 10) : 0;
    const fracMs = Number.parseInt(decMatch[2]!.padEnd(3, "0"), 10);
    const totalMs = wholeSeconds * 1000 + fracMs;
    if (totalMs <= 0) return null;
    return { timeMs: totalMs, penalty };
  }

  // Case 3: Pure digits (csTimer rapid numpad style: last 2 = centiseconds, next 2 = seconds, rest = minutes)
  if (/^\d+$/.test(normalized)) {
    const digits = normalized.replace(/^0+/, "") || "0";
    if (digits === "0") return null;

    if (digits.length <= 2) {
      const centis = Number.parseInt(digits, 10);
      return { timeMs: centis * 10, penalty };
    }
    if (digits.length <= 4) {
      const centis = Number.parseInt(digits.slice(-2), 10);
      const seconds = Number.parseInt(digits.slice(0, -2), 10);
      return { timeMs: seconds * 1000 + centis * 10, penalty };
    }
    if (digits.length <= 6) {
      const centis = Number.parseInt(digits.slice(-2), 10);
      const seconds = Number.parseInt(digits.slice(-4, -2), 10);
      const minutes = Number.parseInt(digits.slice(0, -4), 10);
      if (seconds >= 60) return null;
      return {
        timeMs: (minutes * 60 + seconds) * 1000 + centis * 10,
        penalty,
      };
    }
    return null;
  }

  return null;
}
