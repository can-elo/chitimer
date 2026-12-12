"use client";

import * as React from "react";
import { CornerDownLeft, Keyboard } from "lucide-react";
import { formatSolveTime } from "@/domain/solves/formatting";
import { parseManualTimeInput } from "@/domain/solves/manual-parser";
import type { Penalty, Solve } from "@/domain/solves/types";
import { PostSolveBar } from "@/components/timer/post-solve-bar";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useSessionStore } from "@/store/use-session-store";
import { useSettingsStore } from "@/store/use-settings-store";

interface ManualInputStageProps {
  onOpenSolveDetail: (solve: Solve) => void;
}

export function ManualInputStage({ onOpenSolveDetail }: ManualInputStageProps) {
  const t = useTranslation();
  const activeEventId = useSettingsStore((s) => s.activeEventId);
  const precision = useSettingsStore((s) => s.precision);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const solves = useSessionStore((s) => s.solves);
  const currentScramble = useSessionStore((s) => s.currentScramble);
  const recordSolve = useSessionStore((s) => s.recordSolve);

  const [rawInput, setRawInput] = React.useState("");
  const [selectedPenalty, setSelectedPenalty] = React.useState<Penalty>("OK");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const latestSolve = solves.length > 0 ? solves[solves.length - 1]! : null;
  const parsed = React.useMemo(() => parseManualTimeInput(rawInput), [rawInput]);

  const effectivePenalty: Penalty =
    parsed?.penalty && parsed.penalty !== "OK"
      ? parsed.penalty
      : selectedPenalty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed) {
      setErrorMsg(t.manual.invalidInput);
      return;
    }

    setErrorMsg(null);
    await recordSolve({
      eventId: activeEventId,
      timeMs: parsed.timeMs,
      penalty: effectivePenalty,
      scramble: currentScramble,
      inputMethod: "manual",
    });

    setRawInput("");
    setSelectedPenalty("OK");
    inputRef.current?.focus();
  };

  return (
    <div
      data-timer-ignore="true"
      className="relative flex-1 flex flex-col items-center justify-center w-full px-4 pb-12"
    >
      <div className="w-full max-w-md flex flex-col items-center gap-4">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-elevated px-2.5 py-1 text-[11px] font-medium text-fg-secondary">
          <Keyboard className="h-3.5 w-3.5" />
          <span>{t.manual.badge}</span>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="w-full space-y-3">
          <div className="relative flex items-center">
            <input
              ref={inputRef}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              autoFocus
              value={rawInput}
              onChange={(e) => {
                setRawInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder={t.manual.placeholder}
              className={cn(
                "w-full h-16 rounded-lg border bg-surface px-4 text-center font-mono tabular-nums text-3xl sm:text-4xl text-fg-primary placeholder:text-base placeholder:text-fg-muted/70",
                "focus:outline-none transition-colors",
                errorMsg
                  ? "border-[var(--timer-danger)]"
                  : "border-border-subtle focus:border-border-strong"
              )}
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(["OK", "+2", "DNF"] as const).map((pen) => (
                <Button
                  key={pen}
                  size="sm"
                  variant={selectedPenalty === pen ? "active" : "secondary"}
                  onClick={() => setSelectedPenalty(pen)}
                  className={cn(
                    "font-mono",
                    selectedPenalty === "+2" &&
                      pen === "+2" &&
                      "border-[var(--timer-warn)]/60 text-[var(--timer-warn)]",
                    selectedPenalty === "DNF" &&
                      pen === "DNF" &&
                      "border-[var(--timer-danger)]/60 text-[var(--timer-danger)]"
                  )}
                >
                  {pen === "OK" ? "OK" : pen}
                </Button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {parsed && (
                <span className="font-mono tabular-nums text-xs text-fg-secondary">
                  {t.manual.parsedPreview}:{" "}
                  <strong className="text-fg-primary">
                    {formatSolveTime(
                      { timeMs: parsed.timeMs, penalty: effectivePenalty },
                      precision
                    )}
                  </strong>
                </span>
              )}
              <Button type="submit" size="sm" variant="default" disabled={!parsed}>
                <CornerDownLeft className="h-3.5 w-3.5" />
                {t.manual.submit}
              </Button>
            </div>
          </div>

          <p
            className={cn(
              "text-[11px] text-center min-h-4",
              errorMsg ? "text-[var(--timer-danger)]" : "text-fg-muted"
            )}
          >
            {errorMsg ?? t.manual.hint}
          </p>
        </form>

        <div className="pt-2 flex flex-col items-center gap-2">
          <PostSolveBar
            latestSolve={latestSolve}
            onOpenComment={onOpenSolveDetail}
          />
          <Button
            size="sm"
            variant="ghost"
            onClick={() => updateSettings({ entryMode: "timer" })}
            className="text-[11px] text-fg-muted"
          >
            {t.manual.switchToTimer}
          </Button>
        </div>
      </div>
    </div>
  );
}
