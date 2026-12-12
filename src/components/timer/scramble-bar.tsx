"use client";

import * as React from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  RefreshCw,
} from "lucide-react";
import { getWcaEvent, type WcaEventId } from "@/domain/events/wca-events";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useSessionStore } from "@/store/use-session-store";
import { useSettingsStore } from "@/store/use-settings-store";

interface ScrambleBarProps {
  eventId: WcaEventId;
  onEditOpenChange?: (open: boolean) => void;
}

export function ScrambleBar({ eventId, onEditOpenChange }: ScrambleBarProps) {
  const t = useTranslation();
  const scrambleScale = useSettingsStore((s) => s.scrambleScale);
  const currentScramble = useSessionStore((s) => s.currentScramble);
  const isScrambleLoading = useSessionStore((s) => s.isScrambleLoading);
  const scrambleError = useSessionStore((s) => s.scrambleError);
  const canGoPrevious = useSessionStore((s) => s.canGoPreviousScramble);
  const refreshScramble = useSessionStore((s) => s.refreshScramble);
  const previousScramble = useSessionStore((s) => s.previousScramble);
  const setCustomScramble = useSessionStore((s) => s.setCustomScramble);

  const [copied, setCopied] = React.useState(false);
  const [editOpen, setEditOpen] = React.useState(false);
  const [draft, setDraft] = React.useState("");

  const event = getWcaEvent(eventId);

  const handleOpenEdit = () => {
    setDraft(currentScramble);
    setEditOpen(true);
    onEditOpenChange?.(true);
  };

  const handleEditDialogChange = (open: boolean) => {
    setEditOpen(open);
    onEditOpenChange?.(open);
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.trim()) {
      setCustomScramble(eventId, draft.trim());
    }
    handleEditDialogChange(false);
  };

  const handleCopy = async () => {
    if (!currentScramble) return;
    try {
      await navigator.clipboard.writeText(currentScramble);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  const scrambleFontSize = React.useMemo(() => {
    const baseRem =
      event.scrambleDensity === "dense"
        ? 0.85
        : event.scrambleDensity === "compact"
          ? 1.2
          : 1.05;
    const clamped = Math.min(200, Math.max(0, scrambleScale));
    const mult =
      clamped <= 100
        ? 0.55 + (clamped / 100) * 0.45
        : 1 + ((clamped - 100) / 100) * 0.8;
    return `${(baseRem * mult).toFixed(3)}rem`;
  }, [event.scrambleDensity, scrambleScale]);

  return (
    <div
      data-timer-ignore="true"
      className="w-full max-w-3xl mx-auto px-4 pt-3 sm:pt-5 flex flex-col items-center gap-2"
    >
      <div className="min-h-[3.25rem] flex items-center justify-center text-center">
        {scrambleError ? (
          <div className="flex items-center gap-2 text-xs text-[var(--timer-danger)]">
            <span>{t.scramble.error}</span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void refreshScramble(eventId)}
            >
              {t.scramble.retry}
            </Button>
          </div>
        ) : isScrambleLoading && !currentScramble ? (
          <span className="font-mono text-xs text-fg-muted animate-pulse">
            {t.scramble.loading}
          </span>
        ) : (
          <p
            style={{ fontSize: scrambleFontSize }}
            className={cn(
              "font-mono tracking-wide text-fg-primary select-text max-w-2xl break-words leading-relaxed",
              isScrambleLoading && "opacity-60"
            )}
          >
            {currentScramble}
          </p>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Tooltip content={`${t.scramble.previous} (Alt+←)`}>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t.scramble.previous}
            disabled={!canGoPrevious}
            onClick={() => previousScramble(eventId)}
            className="h-7 w-7"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
        </Tooltip>

        <Tooltip content={`${t.scramble.next} (Alt+→)`}>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t.scramble.next}
            onClick={() => void refreshScramble(eventId)}
            className="h-7 w-7"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5",
                isScrambleLoading && "animate-spin"
              )}
            />
          </Button>
        </Tooltip>

        <Tooltip content={copied ? t.scramble.copied : t.scramble.copy}>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t.scramble.copy}
            disabled={!currentScramble}
            onClick={() => void handleCopy()}
            className="h-7 w-7"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[var(--timer-ready)]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </Button>
        </Tooltip>

        <Tooltip content={t.scramble.editTitle}>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t.scramble.editTitle}
            onClick={handleOpenEdit}
            className="h-7 w-7"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        </Tooltip>

        <Tooltip content={`${t.scramble.next} (Alt+→)`}>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t.scramble.next}
            onClick={() => void refreshScramble(eventId)}
            className="h-7 w-7"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </Tooltip>
      </div>

      <Dialog open={editOpen} onOpenChange={handleEditDialogChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t.scramble.editTitle}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveCustom} className="space-y-3">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t.scramble.editPlaceholder}
              rows={3}
              autoFocus
              className="w-full rounded-md border border-border-subtle bg-canvas px-3 py-2 font-mono text-xs text-fg-primary placeholder:text-fg-muted focus:border-border-strong focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => handleEditDialogChange(false)}
              >
                {t.common.cancel}
              </Button>
              <Button type="submit" variant="default">
                {t.common.save}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
