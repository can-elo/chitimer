import { describe, expect, it } from "vitest";
import {
  createInitialTimerState,
  DEFAULT_TIMER_CONFIG,
  getInspectionRemainingSeconds,
  transitionTimer,
} from "@/domain/timer/state-machine";

describe("timer state machine", () => {
  it("handles standard hold -> ready -> running -> stopped -> idle lifecycle", () => {
    const cfg = { ...DEFAULT_TIMER_CONFIG, inspectionEnabled: false, holdDelayMs: 300 };
    let state = createInitialTimerState();

    // Press start -> holding
    let res = transitionTimer(state, { type: "PRESS_START", now: 1000 }, cfg);
    state = res.state;
    expect(state.phase).toBe("holding");

    // Release too early -> back to idle
    res = transitionTimer(state, { type: "PRESS_END", now: 1200 }, cfg);
    state = res.state;
    expect(state.phase).toBe("idle");

    // Press and hold past 300ms -> ready
    state = transitionTimer(state, { type: "PRESS_START", now: 2000 }, cfg).state;
    state = transitionTimer(state, { type: "TICK", now: 2300 }, cfg).state;
    expect(state.phase).toBe("ready");

    // Release -> running
    state = transitionTimer(state, { type: "PRESS_END", now: 2350 }, cfg).state;
    expect(state.phase).toBe("running");
    expect(state.solveStartedAt).toBe(2350);

    // Stop key -> stopped + SOLVE_COMPLETE
    res = transitionTimer(state, { type: "STOP_INPUT", now: 12350 }, cfg);
    state = res.state;
    expect(state.phase).toBe("stopped");
    expect(res.effects).toEqual([
      { type: "SOLVE_COMPLETE", timeMs: 10000, penalty: "OK" },
    ]);

    // Release before cooldown stays stopped; after cooldown returns to idle
    state = transitionTimer(state, { type: "PRESS_END", now: 12400 }, cfg).state;
    expect(state.phase).toBe("stopped");
    state = transitionTimer(state, { type: "TICK", now: 12750 }, cfg).state;
    expect(state.phase).toBe("idle");
  });

  it("handles WCA 15s inspection with 8s/12s alerts and +2 penalty", () => {
    const cfg = { ...DEFAULT_TIMER_CONFIG, inspectionEnabled: true, holdDelayMs: 300 };
    let state = createInitialTimerState();

    // Press + release starts inspection
    state = transitionTimer(state, { type: "PRESS_START", now: 0 }, cfg).state;
    state = transitionTimer(state, { type: "PRESS_END", now: 100 }, cfg).state;
    expect(state.phase).toBe("inspecting");
    expect(getInspectionRemainingSeconds(state, 100)?.label).toBe("15");

    // 8s alert fires once
    let res = transitionTimer(state, { type: "TICK", now: 8100 }, cfg);
    state = res.state;
    expect(res.effects).toEqual([{ type: "ALERT_8S" }]);

    // Subsequent tick does not re-fire 8s alert
    res = transitionTimer(state, { type: "TICK", now: 9000 }, cfg);
    state = res.state;
    expect(res.effects).toEqual([]);

    // 12s alert fires once
    res = transitionTimer(state, { type: "TICK", now: 12100 }, cfg);
    state = res.state;
    expect(res.effects).toEqual([{ type: "ALERT_12S" }]);

    // At 15.2s -> +2 penalty
    res = transitionTimer(state, { type: "TICK", now: 15300 }, cfg);
    state = res.state;
    expect(state.pendingPenalty).toBe("+2");
    expect(getInspectionRemainingSeconds(state, 15300)?.label).toBe("+2");

    // Hold and release at 16s -> running with pending +2
    state = transitionTimer(state, { type: "PRESS_START", now: 15500 }, cfg).state;
    state = transitionTimer(state, { type: "TICK", now: 15850 }, cfg).state;
    expect(state.phase).toBe("inspecting_ready");
    state = transitionTimer(state, { type: "PRESS_END", now: 16000 }, cfg).state;
    expect(state.phase).toBe("running");

    // Stop after 9.5s -> completes with +2 penalty
    res = transitionTimer(state, { type: "STOP_INPUT", now: 25500 }, cfg);
    expect(res.effects).toEqual([
      { type: "SOLVE_COMPLETE", timeMs: 9500, penalty: "+2" },
    ]);
  });

  it("auto-records DNF when inspection exceeds 17 seconds", () => {
    const cfg = { ...DEFAULT_TIMER_CONFIG, inspectionEnabled: true, holdDelayMs: 300 };
    let state = createInitialTimerState();

    state = transitionTimer(state, { type: "PRESS_START", now: 0 }, cfg).state;
    state = transitionTimer(state, { type: "PRESS_END", now: 100 }, cfg).state;

    const res = transitionTimer(state, { type: "TICK", now: 17100 }, cfg);
    expect(res.state.phase).toBe("stopped");
    expect(res.effects).toContainEqual({
      type: "SOLVE_COMPLETE",
      timeMs: 0,
      penalty: "DNF",
    });
  });

  it("cancels active solve cleanly on CANCEL without recording a solve", () => {
    const cfg = { ...DEFAULT_TIMER_CONFIG, inspectionEnabled: false, holdDelayMs: 0 };
    let state = createInitialTimerState();

    state = transitionTimer(state, { type: "PRESS_START", now: 100 }, cfg).state;
    state = transitionTimer(state, { type: "PRESS_END", now: 150 }, cfg).state;
    expect(state.phase).toBe("running");

    const res = transitionTimer(state, { type: "CANCEL", now: 3000 }, cfg);
    expect(res.state.phase).toBe("idle");
    expect(res.effects).toEqual([{ type: "SOLVE_CANCELLED" }]);
  });
});
