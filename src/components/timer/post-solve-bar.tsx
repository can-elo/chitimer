"use client";

import * as React from "react";
import { MessageSquare, Trash2 } from "lucide-react";
import type { Solve } from "@/domain/solves/types";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useSessionStore } from "@/store/use-session-store";

interface PostSolveBarProps {
  latestSolve: Solve | null;
  onOpenComment: (solve: Solve) => void;
}

export function PostSolveBar({
  latestSolve,
  onOpenComment,
}: PostSolveBarProps) {
  const t = useTranslation();
  const toggleSolvePenalty = useSessionStore((s) => s.toggleSolvePenalty);
  const deleteSolve = useSessionStore((s) => s.deleteSolve);

  if (!latestSolve) {
    return <div className="h-9" aria-hidden="true" />;
  }

  const isPlusTwo = latestSolve.penalty === "+2";
  const isDnf = latestSolve.penalty === "DNF";

  return (
    <div
      data-timer-ignore="true"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="h-9 flex items-center justify-center gap-1.5 px-2"
    >
      <Tooltip content={`${t.shortcuts.togglePlusTwo} (Alt+2)`}>
        <Button
          size="sm"
          variant={isPlusTwo ? "active" : "secondary"}
          onClick={() => void toggleSolvePenalty(latestSolve.id, "+2")}
          className={cn(
            "font-mono min-w-10",
            isPlusTwo &&
              "border-[var(--timer-warn)]/60 text-[var(--timer-warn)]"
          )}
        >
          {t.timer.plusTwoPenalty}
        </Button>
      </Tooltip>

      <Tooltip content={`${t.shortcuts.toggleDnf} (Alt+D)`}>
        <Button
          size="sm"
          variant={isDnf ? "active" : "secondary"}
          onClick={() => void toggleSolvePenalty(latestSolve.id, "DNF")}
          className={cn(
            "font-mono min-w-11",
            isDnf &&
              "border-[var(--timer-danger)]/60 text-[var(--timer-danger)]"
          )}
        >
          {t.timer.dnfPenalty}
        </Button>
      </Tooltip>

      <Tooltip content={t.timer.addComment}>
        <Button
          size="sm"
          variant={latestSolve.comment ? "active" : "secondary"}
          aria-label={t.timer.addComment}
          onClick={() => onOpenComment(latestSolve)}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t.timer.addComment}</span>
        </Button>
      </Tooltip>

      <Tooltip content={`${t.shortcuts.deleteLast} (Alt+⌫)`}>
        <Button
          size="sm"
          variant="danger"
          onClick={() => void deleteSolve(latestSolve.id)}
          aria-label={t.timer.deleteLast}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </Tooltip>
    </div>
  );
}
