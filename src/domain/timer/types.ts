import type { Penalty } from "@/domain/solves/types";

export type TimerPhase =
  | "idle"
  | "holding"
  | "ready"
  | "inspecting"
  | "inspecting_holding"
  | "inspecting_ready"
  | "running"
  | "stopped";

export interface TimerConfig {
  /** Whether 15-second WCA inspection is enabled for the active solve. */
  inspectionEnabled: boolean;
  /** Minimum hold time in ms before timer arms (0, 300, or 550 ms). */
  holdDelayMs: number;
  /** Cooldown in ms after stopping so accidental repeats are ignored. */
  stopCooldownMs: number;
}

export interface TimerMachineState {
  phase: TimerPhase;
  /** Timestamp (performance.now()) when current hold started. */
  holdStartedAt: number | null;
  /** Timestamp when WCA inspection started. */
  inspectionStartedAt: number | null;
  /** Whether 8s / 12s inspection alerts already fired for the current inspection. */
  alert8Fired: boolean;
  alert12Fired: boolean;
  /** Penalty accumulated during inspection ('OK' or '+2'). */
  pendingPenalty: "OK" | "+2";
  /** Timestamp when active solve started running. */
  solveStartedAt: number | null;
  /** Timestamp when active solve stopped. */
  stoppedAt: number | null;
  /** Final recorded ms of the last finished solve for display continuity. */
  lastResultMs: number | null;
  lastResultPenalty: Penalty;
}

export type TimerEvent =
  | { type: "PRESS_START"; now: number }
  | { type: "PRESS_END"; now: number }
  | { type: "STOP_INPUT"; now: number }
  | { type: "TICK"; now: number }
  | { type: "CANCEL"; now: number };

export type TimerEffect =
  | { type: "ALERT_8S" }
  | { type: "ALERT_12S" }
  | { type: "SOLVE_COMPLETE"; timeMs: number; penalty: Penalty }
  | { type: "SOLVE_CANCELLED" };

export interface TimerTransitionResult {
  state: TimerMachineState;
  effects: TimerEffect[];
}
