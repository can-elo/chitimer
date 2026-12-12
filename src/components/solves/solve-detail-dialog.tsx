"use client";

import * as React from "react";
import { Check, Copy, Trash2 } from "lucide-react";
import { formatSolveTime, formatTimeMs } from "@/domain/solves/formatting";
import type { Solve } from "@/domain/solves/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useSessionStore } from "@/store/use-session-store";
import { useSettingsStore } from "@/store/use-settings-store";

interface SolveDetailDialogProps {
  solveId: string | null;
  onClose: () => void;
}

export function SolveDetailDialog({
  solveId,
  onClose,
}: SolveDetailDialogProps) {
  const solves = useSessionStore((s) => s.solves);
  const solveIndex = solveId ? solves.findIndex((s) => s.id === solveId) : -1;
  const solve: Solve | undefined =
    solveIndex >= 0 ? solves[solveIndex] : undefined;

  if (!solve) {
    return null;
  }

  return (
    <SolveDetailDialogBody
      key={solve.id}
      solve={solve}
      solveIndex={solveIndex + 1}
      onClose={onClose}
    />
  );
}

function SolveDetailDialogBody({
  solve,
  solveIndex,
  onClose,
}: {
  solve: Solve;
  solveIndex: number;
  onClose: () => void;
}) {
  const t = useTranslation();
  const precision = useSettingsStore((s) => s.precision);
  const locale = useSettingsStore((s) => s.locale);

  const toggleSolvePenalty = useSessionStore((s) => s.toggleSolvePenalty);
  const updateSolveComment = useSessionStore((s) => s.updateSolveComment);
  const deleteSolve = useSessionStore((s) => s.deleteSolve);

  const [commentDraft, setCommentDraft] = React.useState(solve.comment ?? "");
  const [copied, setCopied] = React.useState(false);

  const handleSaveComment = async () => {
    await updateSolveComment(solve.id, commentDraft);
    onClose();
  };

  const handleDelete = async () => {
    await deleteSolve(solve.id);
    onClose();
  };

  const handleCopyScramble = async () => {
    try {
      await navigator.clipboard.writeText(solve.scramble);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const recordedDate = new Intl.DateTimeFormat(
    locale === "es" ? "es-ES" : "en-US",
    {
      dateStyle: "medium",
      timeStyle: "short",
    }
  ).format(new Date(solve.createdAt));

  return (
    <Dialog open={Boolean(solve)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t.solveDetail.title} #{solveIndex}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-baseline justify-between rounded-md border border-border-subtle bg-canvas px-4 py-3">
            <div>
              <p className="text-[11px] text-fg-muted">{t.solveDetail.time}</p>
              <p
                className={cn(
                  "font-mono tabular-nums text-3xl font-semibold tracking-tight",
                  solve.penalty === "DNF"
                    ? "text-[var(--timer-danger)]"
                    : solve.penalty === "+2"
                      ? "text-[var(--timer-warn)]"
                      : "text-fg-primary"
                )}
              >
                {formatSolveTime(solve, precision)}
              </p>
              {solve.penalty !== "OK" && (
                <p className="mt-0.5 font-mono tabular-nums text-[11px] text-fg-muted">
                  {t.solveDetail.rawTime}: {formatTimeMs(solve.timeMs, precision)}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={solve.penalty === "+2" ? "active" : "secondary"}
                onClick={() => void toggleSolvePenalty(solve.id, "+2")}
                className={cn(
                  "font-mono",
                  solve.penalty === "+2" &&
                    "border-[var(--timer-warn)]/60 text-[var(--timer-warn)]"
                )}
              >
                +2
              </Button>
              <Button
                size="sm"
                variant={solve.penalty === "DNF" ? "active" : "secondary"}
                onClick={() => void toggleSolvePenalty(solve.id, "DNF")}
                className={cn(
                  "font-mono",
                  solve.penalty === "DNF" &&
                    "border-[var(--timer-danger)]/60 text-[var(--timer-danger)]"
                )}
              >
                DNF
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-fg-secondary">
                {t.solveDetail.scramble}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void handleCopyScramble()}
                className="h-6 px-2 text-[11px]"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-[var(--timer-ready)]" />
                    {t.common.copied}
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    {t.common.copy}
                  </>
                )}
              </Button>
            </div>
            <p className="rounded-md border border-border-subtle bg-canvas p-2.5 font-mono text-xs text-fg-primary leading-relaxed select-text break-words">
              {solve.scramble || "—"}
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="solve-comment-input"
              className="text-[11px] font-medium text-fg-secondary"
            >
              {t.solveDetail.comment}
            </label>
            <textarea
              id="solve-comment-input"
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              placeholder={t.solveDetail.commentPlaceholder}
              rows={2}
              className="w-full rounded-md border border-border-subtle bg-canvas px-3 py-2 text-xs text-fg-primary placeholder:text-fg-muted focus:border-border-strong focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-border-subtle">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="danger"
                onClick={() => void handleDelete()}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t.solveDetail.deleteSolve}
              </Button>
              <span className="text-[11px] text-fg-muted hidden sm:inline">
                {recordedDate}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={onClose}>
                {t.common.cancel}
              </Button>
              <Button
                size="sm"
                variant="default"
                onClick={() => void handleSaveComment()}
              >
                {t.common.save}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
