"use client";

import * as React from "react";
import {
  ArrowDownWideNarrow,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  MessageSquare,
  Search,
  Trash2,
} from "lucide-react";
import {
  formatSolveTime,
  formatStatValue,
  getEffectiveTimeMs,
} from "@/domain/solves/formatting";
import { computeSolveTableRows } from "@/domain/solves/stats";
import type { Penalty, Solve } from "@/domain/solves/types";
import { formatSessionSummaryText } from "@/domain/transfer/import-export";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useSessionStore } from "@/store/use-session-store";
import { useSettingsStore } from "@/store/use-settings-store";

interface SolveTableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectSolve: (solve: Solve) => void;
}

const PAGE_SIZE = 100;

export function SolveTableDialog({
  open,
  onOpenChange,
  onSelectSolve,
}: SolveTableDialogProps) {
  const t = useTranslation();
  const precision = useSettingsStore((s) => s.precision);
  const locale = useSettingsStore((s) => s.locale);

  const activeSession = useSessionStore((s) => s.activeSession);
  const solves = useSessionStore((s) => s.solves);
  const stats = useSessionStore((s) => s.stats);
  const toggleSolvePenalty = useSessionStore((s) => s.toggleSolvePenalty);
  const deleteSolve = useSessionStore((s) => s.deleteSolve);

  const [query, setQuery] = React.useState("");
  const [penaltyFilter, setPenaltyFilter] = React.useState<"ALL" | Penalty>(
    "ALL"
  );
  const [sortBy, setSortBy] = React.useState<"newest" | "fastest">("newest");
  const [page, setPage] = React.useState(0);
  const [copiedSummary, setCopiedSummary] = React.useState(false);

  // Only compute full rolling averages while dialog is open
  const allRows = React.useMemo(
    () => (open ? computeSolveTableRows(solves) : []),
    [open, solves]
  );

  const filteredRows = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = allRows.filter((row) => {
      if (penaltyFilter !== "ALL" && row.solve.penalty !== penaltyFilter) {
        return false;
      }
      if (q) {
        const matchesComment = row.solve.comment?.toLowerCase().includes(q);
        const matchesScramble = row.solve.scramble.toLowerCase().includes(q);
        if (!matchesComment && !matchesScramble) return false;
      }
      return true;
    });

    if (sortBy === "fastest") {
      return [...list].sort((a, b) => {
        const ta = getEffectiveTimeMs(a.solve) ?? Number.POSITIVE_INFINITY;
        const tb = getEffectiveTimeMs(b.solve) ?? Number.POSITIVE_INFINITY;
        return ta - tb;
      });
    }
    return [...list].reverse();
  }, [allRows, penaltyFilter, query, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageStart = safePage * PAGE_SIZE;
  const visibleRows = filteredRows.slice(pageStart, pageStart + PAGE_SIZE);

  const dateFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    [locale]
  );

  const handleCopySummary = async () => {
    const text = formatSessionSummaryText(
      activeSession?.name ?? "Session",
      solves,
      stats,
      precision
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[88vh] flex flex-col overflow-hidden p-0">
        {/* Header */}
        <div className="border-b border-border-subtle px-5 pt-5 pb-3.5 shrink-0">
          <DialogHeader className="mb-3">
            <DialogTitle>
              {t.table.title} — {activeSession?.name}
            </DialogTitle>
            <DialogDescription>{t.table.description}</DialogDescription>
          </DialogHeader>

          {/* Compact Summary Strip */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3">
            {[
              { label: t.sidebar.mean, value: stats.sessionMean },
              { label: t.sidebar.single, value: stats.bestSingle },
              { label: t.sidebar.mo3, value: stats.bestMo3 },
              { label: t.sidebar.ao5, value: stats.bestAo5 },
              { label: t.sidebar.ao12, value: stats.bestAo12 },
              { label: t.sidebar.ao100, value: stats.bestAo100 },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-md border border-border-subtle bg-canvas px-2.5 py-1.5"
              >
                <p className="text-[10px] uppercase tracking-wider text-fg-muted">
                  {card.label === t.sidebar.mean
                    ? card.label
                    : `${t.sidebar.best} ${card.label}`}
                </p>
                <p className="font-mono tabular-nums text-xs font-semibold text-fg-primary mt-0.5">
                  {formatStatValue(card.value, precision)}
                </p>
              </div>
            ))}
          </div>

          {/* Filter & Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-fg-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(0);
                  }}
                  placeholder={t.table.searchPlaceholder}
                  className="h-7 w-48 sm:w-56 rounded-md border border-border-subtle bg-canvas pl-8 pr-2.5 text-xs text-fg-primary placeholder:text-fg-muted focus:border-border-strong focus:outline-none"
                />
              </div>

              <div className="inline-flex rounded-md border border-border-subtle bg-canvas p-0.5">
                {(["ALL", "OK", "+2", "DNF"] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setPenaltyFilter(opt);
                      setPage(0);
                    }}
                    className={cn(
                      "px-2 py-0.5 text-[11px] font-mono rounded-sm transition-colors cursor-pointer",
                      penaltyFilter === opt
                        ? "bg-elevated text-fg-primary"
                        : "text-fg-muted hover:text-fg-secondary"
                    )}
                  >
                    {opt === "ALL" ? t.table.filterAll : opt}
                  </button>
                ))}
              </div>

              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSortBy((s) => (s === "newest" ? "fastest" : "newest"));
                  setPage(0);
                }}
              >
                <ArrowDownWideNarrow className="h-3.5 w-3.5" />
                {sortBy === "newest" ? t.table.sortNewest : t.table.sortFastest}
              </Button>
            </div>

            <Button
              size="sm"
              variant="secondary"
              disabled={solves.length === 0}
              onClick={() => void handleCopySummary()}
            >
              {copiedSummary ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--timer-ready)]" />
                  {t.table.summaryCopied}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  {t.table.copySummary}
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Scrollable Table Body */}
        <div className="flex-1 overflow-auto min-h-0">
          {visibleRows.length === 0 ? (
            <div className="py-16 text-center text-xs text-fg-muted">
              {t.table.noMatches}
            </div>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-surface border-b border-border-subtle text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                <tr>
                  <th className="py-2 pl-5 pr-2 w-14">{t.table.colIndex}</th>
                  <th className="py-2 px-2">{t.table.colTime}</th>
                  <th className="py-2 px-2 hidden sm:table-cell">{t.table.colMo3}</th>
                  <th className="py-2 px-2">{t.table.colAo5}</th>
                  <th className="py-2 px-2">{t.table.colAo12}</th>
                  <th className="py-2 px-2 hidden md:table-cell">{t.table.colAo100}</th>
                  <th className="py-2 px-2 hidden lg:table-cell">{t.table.colComment}</th>
                  <th className="py-2 px-2 hidden md:table-cell">{t.table.colDate}</th>
                  <th className="py-2 pl-2 pr-5 text-right w-32" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/50 font-mono tabular-nums text-xs">
                {visibleRows.map((row) => (
                  <tr
                    key={row.solve.id}
                    className="hover:bg-hover/60 transition-colors"
                  >
                    <td className="py-1.5 pl-5 pr-2 text-fg-muted">
                      #{row.index}
                    </td>

                    <td className="py-1.5 px-2">
                      <button
                        type="button"
                        onClick={() => onSelectSolve(row.solve)}
                        className={cn(
                          "font-medium hover:underline cursor-pointer inline-flex items-center gap-1.5",
                          row.solve.penalty === "DNF"
                            ? "text-[var(--timer-danger)]"
                            : row.solve.penalty === "+2"
                              ? "text-[var(--timer-warn)]"
                              : row.isBestSingle
                                ? "text-[var(--timer-ready)]"
                                : "text-fg-primary"
                        )}
                      >
                        <span>{formatSolveTime(row.solve, precision)}</span>
                        {row.isBestSingle && (
                          <span className="rounded bg-[var(--timer-ready)]/15 px-1 py-0.5 text-[9px] font-semibold leading-none text-[var(--timer-ready)]">
                            {t.table.pbBadge}
                          </span>
                        )}
                      </button>
                    </td>

                    <td
                      className={cn(
                        "py-1.5 px-2 hidden sm:table-cell",
                        row.isBestMo3
                          ? "text-[var(--timer-ready)] font-medium"
                          : "text-fg-secondary"
                      )}
                    >
                      {formatStatValue(row.mo3, precision)}
                    </td>

                    <td
                      className={cn(
                        "py-1.5 px-2",
                        row.isBestAo5
                          ? "text-[var(--timer-ready)] font-medium"
                          : "text-fg-secondary"
                      )}
                    >
                      {formatStatValue(row.ao5, precision)}
                    </td>

                    <td
                      className={cn(
                        "py-1.5 px-2",
                        row.isBestAo12
                          ? "text-[var(--timer-ready)] font-medium"
                          : "text-fg-secondary"
                      )}
                    >
                      {formatStatValue(row.ao12, precision)}
                    </td>

                    <td
                      className={cn(
                        "py-1.5 px-2 hidden md:table-cell",
                        row.isBestAo100
                          ? "text-[var(--timer-ready)] font-medium"
                          : "text-fg-secondary"
                      )}
                    >
                      {formatStatValue(row.ao100, precision)}
                    </td>

                    <td className="py-1.5 px-2 hidden lg:table-cell font-sans text-fg-muted max-w-44 truncate">
                      {row.solve.comment ? (
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="h-3 w-3 shrink-0" />
                          <span className="truncate">{row.solve.comment}</span>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>

                    <td className="py-1.5 px-2 hidden md:table-cell font-sans text-[11px] text-fg-muted whitespace-nowrap">
                      {dateFmt.format(new Date(row.solve.createdAt))}
                    </td>

                    <td className="py-1.5 pl-2 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            void toggleSolvePenalty(row.solve.id, "+2")
                          }
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[10px] border transition-colors cursor-pointer",
                            row.solve.penalty === "+2"
                              ? "border-[var(--timer-warn)]/50 text-[var(--timer-warn)] bg-[var(--timer-warn)]/10"
                              : "border-transparent text-fg-muted hover:text-fg-primary hover:bg-hover"
                          )}
                        >
                          +2
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void toggleSolvePenalty(row.solve.id, "DNF")
                          }
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[10px] border transition-colors cursor-pointer",
                            row.solve.penalty === "DNF"
                              ? "border-[var(--timer-danger)]/50 text-[var(--timer-danger)] bg-[var(--timer-danger)]/10"
                              : "border-transparent text-fg-muted hover:text-fg-primary hover:bg-hover"
                          )}
                        >
                          DNF
                        </button>
                        <button
                          type="button"
                          aria-label={t.common.delete}
                          onClick={() => void deleteSolve(row.solve.id)}
                          className="rounded p-1 text-fg-muted hover:text-[var(--timer-danger)] hover:bg-hover transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="border-t border-border-subtle px-5 py-2.5 flex items-center justify-between text-[11px] text-fg-muted shrink-0">
          <span className="font-mono tabular-nums">
            {t.table.showingRange}{" "}
            {filteredRows.length === 0 ? 0 : pageStart + 1}–
            {Math.min(pageStart + PAGE_SIZE, filteredRows.length)} /{" "}
            {filteredRows.length}
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                {t.table.prevPage}
              </Button>
              <span className="font-mono tabular-nums px-1">
                {safePage + 1} / {totalPages}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              >
                {t.table.nextPage}
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
