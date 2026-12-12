"use client";

import * as React from "react";
import { getWcaEvent } from "@/domain/events/wca-events";
import {
  formatSolveTime,
  formatStatValue,
  formatTimeMs,
} from "@/domain/solves/formatting";
import type { InputMethod, Solve } from "@/domain/solves/types";
import {
  createInitialTimerState,
  DEFAULT_TIMER_CONFIG,
  getInspectionRemainingSeconds,
  transitionTimer,
} from "@/domain/timer/state-machine";
import type {
  TimerConfig,
  TimerEffect,
  TimerEvent,
  TimerMachineState,
  TimerPhase,
} from "@/domain/timer/types";
import {
  playInspectionAlert,
  unlockInspectionAudio,
} from "@/infrastructure/audio/inspection-audio";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useHardwareStore } from "@/store/use-hardware-store";
import { useSessionStore } from "@/store/use-session-store";
import { useSettingsStore } from "@/store/use-settings-store";
import { PostSolveBar } from "./post-solve-bar";
import { TimerDisplay } from "./timer-display";

interface TimerStageProps {
  isInteractionBlocked: boolean;
  onOpenSolveDetail: (solve: Solve) => void;
}

const FOCUS_PHASES = new Set<TimerPhase>([
  "holding",
  "ready",
  "inspecting",
  "inspecting_holding",
  "inspecting_ready",
  "running",
]);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return false;
}

function isDropdownOrMenuOpen(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(
    document.querySelector(
      '[role="listbox"], [role="menu"], [data-state="open"][data-radix-select-content]'
    )
  );
}

function isIgnoredTimerElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      '[data-timer-ignore="true"], button, a, input, textarea, select, [role="button"], [role="combobox"], [role="dialog"]'
    )
  );
}

export function TimerStage({
  isInteractionBlocked,
  onOpenSolveDetail,
}: TimerStageProps) {
  const t = useTranslation();

  const activeEventId = useSettingsStore((s) => s.activeEventId);
  const precision = useSettingsStore((s) => s.precision);
  const inspectionSetting = useSettingsStore((s) => s.inspectionEnabled);
  const inspectionAudioMode = useSettingsStore((s) => s.inspectionAudioMode);
  const holdDelayMs = useSettingsStore((s) => s.holdDelayMs);
  const mouseStartEnabled = useSettingsStore((s) => s.mouseStartEnabled);
  const hideTimeWhileSolving = useSettingsStore((s) => s.hideTimeWhileSolving);
  const timerScale = useSettingsStore((s) => s.timerScale);
  const timerFontWeight = useSettingsStore((s) => s.timerFontWeight);
  const showInlineAverages = useSettingsStore((s) => s.showInlineAverages);
  const locale = useSettingsStore((s) => s.locale);

  const solves = useSessionStore((s) => s.solves);
  const stats = useSessionStore((s) => s.stats);
  const currentScramble = useSessionStore((s) => s.currentScramble);
  const recordSolve = useSessionStore((s) => s.recordSolve);
  const setFocusMode = useSessionStore((s) => s.setFocusMode);
  const isFocusMode = useSessionStore((s) => s.isFocusMode);

  const stackmatStatus = useHardwareStore((s) => s.stackmatStatus);
  const stackmatState = useHardwareStore((s) => s.stackmatState);
  const stackmatTimeMs = useHardwareStore((s) => s.stackmatTimeMs);
  const bluetoothSolving = useHardwareStore((s) => s.bluetoothSolving);
  const bluetoothSolveStartedAt = useHardwareStore(
    (s) => s.bluetoothSolveStartedAt
  );

  const eventDef = getWcaEvent(activeEventId);
  const effectiveInspectionEnabled =
    inspectionSetting && eventDef.supportsInspection;

  const latestSolve = solves.length > 0 ? solves[solves.length - 1]! : null;

  const machineRef = React.useRef<TimerMachineState>(createInitialTimerState());
  const digitRef = React.useRef<HTMLSpanElement | null>(null);
  const rafRef = React.useRef<number | null>(null);
  const inputMethodRef = React.useRef<InputMethod>("keyboard");
  const activePointerIdRef = React.useRef<number | null>(null);

  const [phase, setPhase] = React.useState<TimerPhase>("idle");
  const [inspectionLabel, setInspectionLabel] = React.useState<string>("15");
  const [inspectionWarning, setInspectionWarning] = React.useState(false);
  const [inspectionPlusTwo, setInspectionPlusTwo] = React.useState(false);

  // Keep latest config & callbacks in refs synced via effect (React 19 strict)
  const configRef = React.useRef<TimerConfig>({
    ...DEFAULT_TIMER_CONFIG,
    inspectionEnabled: effectiveInspectionEnabled,
    holdDelayMs,
  });

  const contextRef = React.useRef({
    activeEventId,
    precision,
    inspectionAudioMode,
    hideTimeWhileSolving,
    locale,
    currentScramble,
    isInteractionBlocked,
    recordSolve,
    setFocusMode,
  });

  React.useEffect(() => {
    configRef.current = {
      ...DEFAULT_TIMER_CONFIG,
      inspectionEnabled: effectiveInspectionEnabled,
      holdDelayMs,
    };
    contextRef.current = {
      activeEventId,
      precision,
      inspectionAudioMode,
      hideTimeWhileSolving,
      locale,
      currentScramble,
      isInteractionBlocked,
      recordSolve,
      setFocusMode,
    };
  }, [
    activeEventId,
    currentScramble,
    effectiveInspectionEnabled,
    hideTimeWhileSolving,
    holdDelayMs,
    inspectionAudioMode,
    isInteractionBlocked,
    locale,
    precision,
    recordSolve,
    setFocusMode,
  ]);

  const runEffects = React.useCallback((effects: TimerEffect[]) => {
    const ctx = contextRef.current;
    for (const effect of effects) {
      if (effect.type === "ALERT_8S") {
        playInspectionAlert("8s", ctx.inspectionAudioMode, ctx.locale);
      } else if (effect.type === "ALERT_12S") {
        playInspectionAlert("12s", ctx.inspectionAudioMode, ctx.locale);
      } else if (effect.type === "SOLVE_COMPLETE") {
        void ctx.recordSolve({
          eventId: ctx.activeEventId,
          timeMs: effect.timeMs,
          penalty: effect.penalty,
          scramble: ctx.currentScramble,
          inputMethod: inputMethodRef.current,
        });
      }
    }
  }, []);

  const syncVisualFromMachine = React.useCallback((now: number) => {
    const state = machineRef.current;
    const ctx = contextRef.current;

    setPhase((prev) => (prev === state.phase ? prev : state.phase));
    ctx.setFocusMode(FOCUS_PHASES.has(state.phase));

    if (
      state.phase === "inspecting" ||
      state.phase === "inspecting_holding" ||
      state.phase === "inspecting_ready"
    ) {
      const info = getInspectionRemainingSeconds(state, now);
      if (info) {
        setInspectionLabel((prev) => (prev === info.label ? prev : info.label));
        setInspectionWarning((prev) =>
          prev === info.isWarning ? prev : info.isWarning
        );
        setInspectionPlusTwo((prev) =>
          prev === info.isPlusTwo ? prev : info.isPlusTwo
        );
        if (digitRef.current) {
          digitRef.current.textContent = info.label;
        }
      }
    } else if (
      state.phase === "running" &&
      state.solveStartedAt !== null &&
      !ctx.hideTimeWhileSolving &&
      digitRef.current
    ) {
      digitRef.current.textContent = formatTimeMs(
        now - state.solveStartedAt,
        ctx.precision
      );
    }
  }, []);

  const stopLoop = React.useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const startLoop = React.useCallback(() => {
    if (rafRef.current !== null) return;

    const tick = () => {
      const now = performance.now();
      const result = transitionTimer(
        machineRef.current,
        { type: "TICK", now },
        configRef.current
      );
      machineRef.current = result.state;
      if (result.effects.length > 0) {
        runEffects(result.effects);
      }
      syncVisualFromMachine(now);

      if (machineRef.current.phase === "idle") {
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [runEffects, syncVisualFromMachine]);

  const dispatch = React.useCallback(
    (event: TimerEvent) => {
      const result = transitionTimer(
        machineRef.current,
        event,
        configRef.current
      );
      machineRef.current = result.state;
      if (result.effects.length > 0) {
        runEffects(result.effects);
      }
      syncVisualFromMachine(event.now);

      if (machineRef.current.phase !== "idle") {
        startLoop();
      } else {
        stopLoop();
      }
    },
    [runEffects, startLoop, stopLoop, syncVisualFromMachine]
  );

  // Cleanup animation frame and focus mode on unmount (including event switch remount)
  React.useEffect(() => {
    return () => {
      stopLoop();
      setFocusMode(false);
    };
  }, [setFocusMode, stopLoop]);

  // Global keyboard handling
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const ctx = contextRef.current;
      const currentPhase = machineRef.current.phase;

      if (currentPhase === "running") {
        if (e.key === "Escape") {
          e.preventDefault();
          dispatch({ type: "CANCEL", now: performance.now() });
          return;
        }
        if (
          e.key === "Shift" ||
          e.key === "Control" ||
          e.key === "Alt" ||
          e.key === "Meta"
        ) {
          return;
        }
        e.preventDefault();
        dispatch({ type: "STOP_INPUT", now: performance.now() });
        return;
      }

      if (
        ctx.isInteractionBlocked ||
        isEditableTarget(e.target) ||
        isDropdownOrMenuOpen()
      ) {
        return;
      }

      if (e.key === "Escape" && currentPhase !== "idle") {
        e.preventDefault();
        dispatch({ type: "CANCEL", now: performance.now() });
        return;
      }

      if (e.code === "Space" && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        e.stopPropagation();
        if (
          document.activeElement instanceof HTMLElement &&
          document.activeElement !== document.body
        ) {
          document.activeElement.blur();
        }
        if (e.repeat) return;
        unlockInspectionAudio();
        inputMethodRef.current = "keyboard";
        dispatch({ type: "PRESS_START", now: performance.now() });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        if (machineRef.current.phase !== "idle") {
          e.preventDefault();
          e.stopPropagation();
        }
        dispatch({ type: "PRESS_END", now: performance.now() });
      }
    };

    const onWindowBlur = () => {
      if (
        machineRef.current.phase === "holding" ||
        machineRef.current.phase === "ready" ||
        machineRef.current.phase === "inspecting_holding" ||
        machineRef.current.phase === "inspecting_ready"
      ) {
        dispatch({ type: "CANCEL", now: performance.now() });
      }
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("keyup", onKeyUp, { capture: true });
    window.addEventListener("blur", onWindowBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("keyup", onKeyUp, { capture: true });
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [dispatch]);

  // Pointer (touch + optional mouse) handlers on the central timer zone
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isInteractionBlocked) return;
    if (isIgnoredTimerElement(e.target)) return;

    const isMouse = e.pointerType === "mouse";
    if (isMouse) {
      if (!mouseStartEnabled || e.button !== 0) return;
    }

    unlockInspectionAudio();
    const now = performance.now();

    if (machineRef.current.phase === "running") {
      e.preventDefault();
      dispatch({ type: "STOP_INPUT", now });
      return;
    }

    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }

    inputMethodRef.current = e.pointerType === "touch" ? "touch" : "keyboard";
    dispatch({ type: "PRESS_START", now });
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current === null) {
      return;
    }
    if (e.pointerId !== activePointerIdRef.current) {
      return;
    }
    activePointerIdRef.current = null;
    dispatch({ type: "PRESS_END", now: performance.now() });
  };

  // Drive live digits while solving on a connected Bluetooth smart cube
  React.useEffect(() => {
    if (!bluetoothSolving || bluetoothSolveStartedAt === null) return;
    let id = 0;
    const tickBt = () => {
      if (digitRef.current && !hideTimeWhileSolving) {
        digitRef.current.textContent = formatTimeMs(
          performance.now() - bluetoothSolveStartedAt,
          precision
        );
      }
      id = requestAnimationFrame(tickBt);
    };
    id = requestAnimationFrame(tickBt);
    return () => cancelAnimationFrame(id);
  }, [bluetoothSolving, bluetoothSolveStartedAt, hideTimeWhileSolving, precision]);

  const stackmatOverridePhase: TimerPhase | null =
    stackmatStatus === "connected"
      ? stackmatState === "ready"
        ? "ready"
        : stackmatState === "both_hands" ||
            stackmatState === "left_hand" ||
            stackmatState === "right_hand"
          ? "holding"
          : stackmatState === "running"
            ? "running"
            : null
      : null;

  const displayPhase: TimerPhase = bluetoothSolving
    ? "running"
    : stackmatOverridePhase ?? phase;

  const staticText = (() => {
    if (stackmatStatus === "connected" && stackmatOverridePhase) {
      return formatTimeMs(stackmatTimeMs, precision);
    }
    if (
      phase === "inspecting" ||
      phase === "inspecting_holding" ||
      phase === "inspecting_ready"
    ) {
      return inspectionLabel;
    }
    if (phase === "running" || bluetoothSolving) {
      return formatTimeMs(0, precision);
    }
    if (phase === "ready" || phase === "holding") {
      return effectiveInspectionEnabled
        ? latestSolve
          ? formatSolveTime(latestSolve, precision)
          : formatTimeMs(0, precision)
        : formatTimeMs(0, precision);
    }
    if (latestSolve) {
      return formatSolveTime(latestSolve, precision);
    }
    return formatTimeMs(0, precision);
  })();

  const statusHint = (() => {
    if (phase === "running") return "";
    if (phase === "ready" || phase === "inspecting_ready") {
      return t.timer.ready;
    }
    if (phase === "inspecting" || phase === "inspecting_holding") {
      return t.timer.inspecting;
    }
    return effectiveInspectionEnabled
      ? t.timer.holdSpaceInspectionHint
      : t.timer.holdSpaceHint;
  })();

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      className={cn(
        "relative flex-1 flex flex-col items-center justify-center w-full select-none touch-none px-4 pb-12"
      )}
    >
      <div className="flex flex-col items-center gap-4">
        <TimerDisplay
          digitRef={digitRef}
          phase={displayPhase}
          staticText={staticText}
          scalePercent={timerScale}
          fontWeight={timerFontWeight}
          isInspectionWarning={inspectionWarning}
          isInspectionPlusTwo={inspectionPlusTwo}
          hideWhileSolving={hideTimeWhileSolving}
          hiddenLabel={t.timer.solvingHidden}
        />

        <p
          className={cn(
            "h-5 text-xs font-medium tracking-tight text-fg-muted text-center transition-opacity duration-100",
            displayPhase === "running" && "opacity-0",
            (displayPhase === "ready" || displayPhase === "inspecting_ready") &&
              "text-[var(--timer-ready)]",
            (displayPhase === "inspecting" ||
              displayPhase === "inspecting_holding") &&
              "text-fg-secondary"
          )}
        >
          {statusHint}
        </p>

        <div
          className={cn(
            "flex flex-col items-center gap-2.5 transition-opacity duration-100",
            isFocusMode && "opacity-0 pointer-events-none"
          )}
        >
          <PostSolveBar
            latestSolve={latestSolve}
            onOpenComment={onOpenSolveDetail}
          />

          {showInlineAverages && (stats.currentAo5 || stats.currentAo12) && (
            <div
              data-timer-ignore="true"
              className="flex items-center gap-3 font-mono tabular-nums text-xs text-fg-muted"
            >
              <span>
                ao5:{" "}
                <strong className="font-medium text-fg-secondary">
                  {formatStatValue(stats.currentAo5, precision)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ao12:{" "}
                <strong className="font-medium text-fg-secondary">
                  {formatStatValue(stats.currentAo12, precision)}
                </strong>
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
