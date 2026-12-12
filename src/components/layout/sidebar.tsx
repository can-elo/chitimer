"use client";

import * as React from "react";
import { FolderCog, Table2, Trash2, X } from "lucide-react";
import { getWcaEvent } from "@/domain/events/wca-events";
import { formatStatValue } from "@/domain/solves/formatting";
import type { Solve } from "@/domain/solves/types";
import { SolveList } from "@/components/solves/solve-list";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip } from "@/components/ui/tooltip";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useSessionStore } from "@/store/use-session-store";
import { useSettingsStore } from "@/store/use-settings-store";

interface SidebarProps {
  onSelectSolve: (solve: Solve) => void;
  onOpenSessionManager: () => void;
  onOpenFullTable: () => void;
  onCloseMobile?: () => void;
  resizable?: boolean;
  className?: string;
}

export function Sidebar({
  onSelectSolve,
  onOpenSessionManager,
  onOpenFullTable,
  onCloseMobile,
  resizable = false,
  className,
}: SidebarProps) {
  const t = useTranslation();
  const precision = useSettingsStore((s) => s.precision);
  const sidebarWidthPx = useSettingsStore((s) => s.sidebarWidthPx);
  const sidebarSide = useSettingsStore((s) => s.sidebarSide);
  const sidebarFontScale = useSettingsStore((s) => s.sidebarFontScale);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const sessions = useSessionStore((s) => s.sessions);
  const sessionCounts = useSessionStore((s) => s.sessionCounts);
  const activeSession = useSessionStore((s) => s.activeSession);
  const selectSession = useSessionStore((s) => s.selectSession);
  const solves = useSessionStore((s) => s.solves);
  const stats = useSessionStore((s) => s.stats);
  const clearActiveSession = useSessionStore((s) => s.clearActiveSession);

  const [confirmClearScope, setConfirmClearScope] = React.useState<string | null>(
    null
  );
  const [isResizing, setIsResizing] = React.useState(false);

  const dragRef = React.useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
  } | null>(null);

  const currentScope = `${activeSession?.id ?? "none"}:${solves.length}`;
  const confirmClear = confirmClearScope === currentScope && solves.length > 0;

  // Map 0..200% scale to readable multiplier (0% -> 0.65x, 100% -> 1.0x, 200% -> 1.65x)
  const fontMultiplier =
    sidebarFontScale <= 100
      ? 0.65 + (sidebarFontScale / 100) * 0.35
      : 1 + ((sidebarFontScale - 100) / 100) * 0.65;

  const statValuePx = Math.round(12 * fontMultiplier * 10) / 10;
  const statLabelPx = Math.round(11 * fontMultiplier * 10) / 10;

  const handleResizeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsResizing(true);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startWidth: sidebarWidthPx,
    };
  };

  const handleResizeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - dragRef.current.startX;
    const delta = sidebarSide === "right" ? -dx : dx;
    const nextWidth = Math.min(
      460,
      Math.max(200, Math.round(dragRef.current.startWidth + delta))
    );
    updateSettings({ sidebarWidthPx: nextWidth });
  };

  const handleResizeEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      setIsResizing(false);
    }
  };

  const statRows = [
    {
      label: t.sidebar.single,
      current: stats.currentSingle,
      best: stats.bestSingle,
    },
    { label: t.sidebar.mo3, current: stats.currentMo3, best: stats.bestMo3 },
    { label: t.sidebar.ao5, current: stats.currentAo5, best: stats.bestAo5 },
    { label: t.sidebar.ao12, current: stats.currentAo12, best: stats.bestAo12 },
    {
      label: t.sidebar.ao100,
      current: stats.currentAo100,
      best: stats.bestAo100,
    },
  ];

  return (
    <aside
      data-timer-ignore="true"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      style={resizable ? { width: `${sidebarWidthPx}px` } : undefined}
      className={cn(
        "relative flex h-full shrink-0 flex-col border-r border-border-subtle panel-translucent backdrop-blur-md",
        !resizable && "w-64",
        className
      )}
    >
      {/* Interactive Edge Resize Handle (Desktop) */}
      {resizable && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sidebar"
          onPointerDown={handleResizeDown}
          onPointerMove={handleResizeMove}
          onPointerUp={handleResizeEnd}
          onPointerCancel={handleResizeEnd}
          onDoubleClick={() => updateSettings({ sidebarWidthPx: 256 })}
          title="Drag to resize · Double-click to reset"
          className={cn(
            "group absolute inset-y-0 z-30 w-2.5 cursor-ew-resize select-none touch-none flex items-center justify-center",
            sidebarSide === "right" ? "-left-1" : "-right-1"
          )}
        >
          <span
            className={cn(
              "h-full w-[2px] transition-colors",
              isResizing
                ? "bg-fg-primary"
                : "bg-transparent group-hover:bg-border-strong"
            )}
          />
          <span
            className={cn(
              "absolute h-10 w-1 rounded-full transition-opacity",
              isResizing
                ? "opacity-100 bg-fg-primary"
                : "opacity-0 group-hover:opacity-100 bg-fg-secondary"
            )}
          />
        </div>
      )}

      {/* Session Selector Header */}
      <div className="border-b border-border-subtle px-3 py-2.5 space-y-2">
        <div className="flex items-center gap-1.5">
          <Select
            value={activeSession?.id ?? ""}
            onValueChange={(id) => void selectSession(id)}
          >
            <SelectTrigger
              aria-label={t.sidebar.sessionTitle}
              className="h-7 flex-1 min-w-0 text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sessions.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  <span className="flex items-center justify-between gap-2 min-w-0">
                    <span className="truncate max-w-[125px]">{s.name}</span>
                    <span className="font-mono text-[10px] text-fg-muted whitespace-nowrap shrink-0">
                      {getWcaEvent(s.eventId).shortName} ·{" "}
                      {sessionCounts[s.id] ?? 0}
                    </span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Tooltip content={t.sidebar.manageSessions}>
            <Button
              size="icon"
              variant="secondary"
              aria-label={t.sidebar.manageSessions}
              onClick={onOpenSessionManager}
              className="h-7 w-7 shrink-0"
            >
              <FolderCog className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>

          {onCloseMobile && (
            <Button
              size="icon"
              variant="ghost"
              aria-label={t.common.close}
              onClick={onCloseMobile}
              className="h-7 w-7 shrink-0 lg:hidden"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        <div
          style={{ fontSize: `${statLabelPx}px` }}
          className="flex items-center justify-between text-fg-muted font-mono tabular-nums"
        >
          <span className="truncate pr-1">
            {stats.count} {t.sidebar.solvesCount} · {t.sidebar.mean}:{" "}
            <span className="text-fg-secondary">
              {formatStatValue(stats.sessionMean, precision)}
            </span>
          </span>

          <div className="flex items-center gap-0.5 shrink-0">
            <Tooltip content={`${t.sidebar.openFullTable} (Alt+T)`}>
              <Button
                size="icon"
                variant="ghost"
                aria-label={t.sidebar.openFullTable}
                onClick={onOpenFullTable}
                className="h-6 w-6 text-fg-muted hover:text-fg-primary"
              >
                <Table2 className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>

            {solves.length > 0 && !confirmClear && (
              <Tooltip content={t.sidebar.clearSession}>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t.sidebar.clearSession}
                  onClick={() => setConfirmClearScope(currentScope)}
                  className="h-6 w-6 text-fg-muted hover:text-[var(--timer-danger)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </Tooltip>
            )}
          </div>
        </div>
      </div>

      {/* Inline Clear Confirmation */}
      {confirmClear && (
        <div className="border-b border-border-subtle bg-elevated px-3 py-2 space-y-2">
          <p className="text-[11px] text-fg-primary">
            {t.sidebar.clearSessionConfirm}
          </p>
          <div className="flex items-center justify-end gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setConfirmClearScope(null)}
            >
              {t.common.cancel}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                void clearActiveSession();
                setConfirmClearScope(null);
              }}
            >
              {t.common.confirm}
            </Button>
          </div>
        </div>
      )}

      {/* Compact WCA Stats Matrix */}
      <div className="border-b border-border-subtle px-3.5 py-2.5">
        <div className="grid grid-cols-[4rem_1fr_1fr] items-center pb-1.5 text-[10px] font-medium uppercase tracking-wider text-fg-muted">
          <span>{t.sidebar.statsTitle}</span>
          <span className="text-right">{t.sidebar.current}</span>
          <span className="text-right">{t.sidebar.best}</span>
        </div>

        <div className="space-y-1">
          {statRows.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-[4rem_1fr_1fr] items-center"
            >
              <span
                style={{ fontSize: `${statLabelPx}px` }}
                className="text-fg-secondary"
              >
                {row.label}
              </span>
              <span
                style={{ fontSize: `${statValuePx}px` }}
                className="text-right font-mono tabular-nums text-fg-primary"
              >
                {formatStatValue(row.current, precision)}
              </span>
              <span
                style={{ fontSize: `${statValuePx}px` }}
                className="text-right font-mono tabular-nums text-fg-secondary"
              >
                {formatStatValue(row.best, precision)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Scrollable Solve List */}
      <SolveList
        solves={solves}
        onSelectSolve={onSelectSolve}
        fontScaleMultiplier={fontMultiplier}
      />
    </aside>
  );
}
