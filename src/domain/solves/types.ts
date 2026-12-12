import type { WcaEventId } from "@/domain/events/wca-events";

export type Penalty = "OK" | "+2" | "DNF";

export type InputMethod =
  | "keyboard"
  | "touch"
  | "manual"
  | "stackmat"
  | "bluetooth";

export type DisplayPrecision = 2 | 3;

export interface Solve {
  id: string;
  sessionId: string;
  eventId: WcaEventId;
  /** Raw solve duration in integer milliseconds (excludes +2 penalty). */
  timeMs: number;
  penalty: Penalty;
  scramble: string;
  comment?: string;
  inputMethod: InputMethod;
  createdAt: number;
  updatedAt: number;
  /** Reserved for future FMC, Multi-Blind, or smart-cube phase splits. */
  extra?: Record<string, unknown>;
}

export interface Session {
  id: string;
  name: string;
  eventId: WcaEventId;
  createdAt: number;
  updatedAt: number;
  order: number;
}

export type StatValue =
  | { kind: "time"; ms: number }
  | { kind: "dnf" }
  | null;

export interface SessionStatsSummary {
  count: number;
  validCount: number;
  currentSingle: StatValue;
  bestSingle: StatValue;
  currentMo3: StatValue;
  bestMo3: StatValue;
  currentAo5: StatValue;
  bestAo5: StatValue;
  currentAo12: StatValue;
  bestAo12: StatValue;
  currentAo100: StatValue;
  bestAo100: StatValue;
  sessionMean: StatValue;
}
