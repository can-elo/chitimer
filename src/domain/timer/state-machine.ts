import type {
  TimerConfig,
  TimerEffect,
  TimerEvent,
  TimerMachineState,
  TimerTransitionResult,
} from "./types";

export const INSPECTION_LIMIT_MS = 15_000;
export const INSPECTION_DNF_LIMIT_MS = 17_000;
export const INSPECTION_ALERT_8S_MS = 8_000;
export const INSPECTION_ALERT_12S_MS = 12_000;

export const DEFAULT_TIMER_CONFIG: TimerConfig = {
  inspectionEnabled: false,
  holdDelayMs: 300,
  stopCooldownMs: 350,
};

export function createInitialTimerState(): TimerMachineState {
  return {
    phase: "idle",
    holdStartedAt: null,
    inspectionStartedAt: null,
    alert8Fired: false,
    alert12Fired: false,
    pendingPenalty: "OK",
    solveStartedAt: null,
    stoppedAt: null,
    lastResultMs: null,
    lastResultPenalty: "OK",
  };
}

function evaluateInspectionTick(
  state: TimerMachineState,
  now: number
): TimerTransitionResult {
  if (state.inspectionStartedAt === null) {
    return { state, effects: [] };
  }

  const elapsed = now - state.inspectionStartedAt;
  const effects: TimerEffect[] = [];
  let nextState = state;

  if (!nextState.alert8Fired && elapsed >= INSPECTION_ALERT_8S_MS) {
    nextState = { ...nextState, alert8Fired: true };
    effects.push({ type: "ALERT_8S" });
  }

  if (!nextState.alert12Fired && elapsed >= INSPECTION_ALERT_12S_MS) {
    nextState = { ...nextState, alert12Fired: true };
    effects.push({ type: "ALERT_12S" });
  }

  if (elapsed >= INSPECTION_DNF_LIMIT_MS) {
    effects.push({ type: "SOLVE_COMPLETE", timeMs: 0, penalty: "DNF" });
    return {
      state: {
        ...createInitialTimerState(),
        phase: "stopped",
        stoppedAt: now,
        lastResultMs: 0,
        lastResultPenalty: "DNF",
      },
      effects,
    };
  }

  if (elapsed >= INSPECTION_LIMIT_MS && nextState.pendingPenalty !== "+2") {
    nextState = { ...nextState, pendingPenalty: "+2" };
  }

  return { state: nextState, effects };
}

export function transitionTimer(
  state: TimerMachineState,
  event: TimerEvent,
  config: TimerConfig
): TimerTransitionResult {
  const { now } = event;

  if (event.type === "CANCEL") {
    if (
      state.phase === "running" ||
      state.phase === "inspecting" ||
      state.phase === "inspecting_holding" ||
      state.phase === "inspecting_ready" ||
      state.phase === "holding" ||
      state.phase === "ready"
    ) {
      return {
        state: {
          ...createInitialTimerState(),
          lastResultMs: state.lastResultMs,
          lastResultPenalty: state.lastResultPenalty,
        },
        effects: [{ type: "SOLVE_CANCELLED" }],
      };
    }
    return { state, effects: [] };
  }

  switch (state.phase) {
    case "idle": {
      if (event.type === "PRESS_START") {
        if (config.inspectionEnabled) {
          // Pressing and releasing starts inspection; stay in holding until release
          return {
            state: {
              ...state,
              phase: "holding",
              holdStartedAt: now,
            },
            effects: [],
          };
        }

        if (config.holdDelayMs <= 0) {
          return {
            state: {
              ...state,
              phase: "ready",
              holdStartedAt: now,
            },
            effects: [],
          };
        }

        return {
          state: {
            ...state,
            phase: "holding",
            holdStartedAt: now,
          },
          effects: [],
        };
      }
      return { state, effects: [] };
    }

    case "holding": {
      if (event.type === "TICK") {
        if (
          !config.inspectionEnabled &&
          state.holdStartedAt !== null &&
          now - state.holdStartedAt >= config.holdDelayMs
        ) {
          return {
            state: { ...state, phase: "ready" },
            effects: [],
          };
        }
        return { state, effects: [] };
      }

      if (event.type === "PRESS_END") {
        if (config.inspectionEnabled) {
          return {
            state: {
              ...state,
              phase: "inspecting",
              holdStartedAt: null,
              inspectionStartedAt: now,
              alert8Fired: false,
              alert12Fired: false,
              pendingPenalty: "OK",
            },
            effects: [],
          };
        }

        // Released before hold delay elapsed -> back to idle
        return {
          state: { ...state, phase: "idle", holdStartedAt: null },
          effects: [],
        };
      }

      return { state, effects: [] };
    }

    case "ready": {
      if (event.type === "PRESS_END") {
        return {
          state: {
            ...state,
            phase: "running",
            holdStartedAt: null,
            solveStartedAt: now,
            pendingPenalty: "OK",
          },
          effects: [],
        };
      }
      return { state, effects: [] };
    }

    case "inspecting": {
      if (event.type === "TICK") {
        return evaluateInspectionTick(state, now);
      }

      if (event.type === "PRESS_START") {
        const tickResult = evaluateInspectionTick(state, now);
        if (tickResult.state.phase !== "inspecting") {
          return tickResult;
        }
        const nextPhase =
          config.holdDelayMs <= 0 ? "inspecting_ready" : "inspecting_holding";
        return {
          state: {
            ...tickResult.state,
            phase: nextPhase,
            holdStartedAt: now,
          },
          effects: tickResult.effects,
        };
      }

      return { state, effects: [] };
    }

    case "inspecting_holding": {
      if (event.type === "TICK") {
        const tickResult = evaluateInspectionTick(state, now);
        if (tickResult.state.phase !== "inspecting_holding") {
          return tickResult;
        }
        if (
          tickResult.state.holdStartedAt !== null &&
          now - tickResult.state.holdStartedAt >= config.holdDelayMs
        ) {
          return {
            state: { ...tickResult.state, phase: "inspecting_ready" },
            effects: tickResult.effects,
          };
        }
        return tickResult;
      }

      if (event.type === "PRESS_END") {
        // Released early -> stay inspecting without resetting countdown
        return {
          state: {
            ...state,
            phase: "inspecting",
            holdStartedAt: null,
          },
          effects: [],
        };
      }

      return { state, effects: [] };
    }

    case "inspecting_ready": {
      if (event.type === "TICK") {
        return evaluateInspectionTick(state, now);
      }

      if (event.type === "PRESS_END") {
        const tickResult = evaluateInspectionTick(state, now);
        if (tickResult.state.phase !== "inspecting_ready") {
          return tickResult;
        }
        return {
          state: {
            ...tickResult.state,
            phase: "running",
            holdStartedAt: null,
            inspectionStartedAt: null,
            solveStartedAt: now,
          },
          effects: tickResult.effects,
        };
      }

      return { state, effects: [] };
    }

    case "running": {
      if (event.type === "STOP_INPUT" || event.type === "PRESS_START") {
        const elapsedMs =
          state.solveStartedAt !== null
            ? Math.max(1, Math.floor(now - state.solveStartedAt))
            : 0;
        const penalty = state.pendingPenalty;

        return {
          state: {
            ...createInitialTimerState(),
            phase: "stopped",
            stoppedAt: now,
            lastResultMs: elapsedMs,
            lastResultPenalty: penalty,
          },
          effects: [
            {
              type: "SOLVE_COMPLETE",
              timeMs: elapsedMs,
              penalty,
            },
          ],
        };
      }
      return { state, effects: [] };
    }

    case "stopped": {
      if (event.type === "TICK" || event.type === "PRESS_END") {
        if (
          state.stoppedAt === null ||
          now - state.stoppedAt >= config.stopCooldownMs
        ) {
          return {
            state: {
              ...state,
              phase: "idle",
              stoppedAt: null,
            },
            effects: [],
          };
        }
      }
      return { state, effects: [] };
    }
  }
}

export function getInspectionRemainingSeconds(
  state: TimerMachineState,
  now: number
): { label: string; isPlusTwo: boolean; isWarning: boolean } | null {
  if (
    (state.phase !== "inspecting" &&
      state.phase !== "inspecting_holding" &&
      state.phase !== "inspecting_ready") ||
    state.inspectionStartedAt === null
  ) {
    return null;
  }

  const elapsed = now - state.inspectionStartedAt;
  if (elapsed >= INSPECTION_DNF_LIMIT_MS) {
    return { label: "DNF", isPlusTwo: true, isWarning: true };
  }
  if (elapsed >= INSPECTION_LIMIT_MS) {
    return { label: "+2", isPlusTwo: true, isWarning: true };
  }

  const remaining = Math.ceil((INSPECTION_LIMIT_MS - elapsed) / 1000);
  return {
    label: String(Math.max(1, remaining)),
    isPlusTwo: false,
    isWarning: elapsed >= INSPECTION_ALERT_8S_MS,
  };
}
