"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { useTranslation } from "@/i18n/use-translation";

interface ShortcutsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShortcutsDialog({ open, onOpenChange }: ShortcutsDialogProps) {
  const t = useTranslation();

  const items: Array<{ label: string; keys: string[] }> = [
    { label: t.shortcuts.startStop, keys: ["Space"] },
    { label: t.shortcuts.cancelSolve, keys: ["Esc"] },
    { label: t.shortcuts.togglePlusTwo, keys: ["Alt", "2"] },
    { label: t.shortcuts.toggleDnf, keys: ["Alt", "D"] },
    { label: t.shortcuts.deleteLast, keys: ["Alt", "⌫"] },
    { label: t.shortcuts.nextScramble, keys: ["Alt", "→"] },
    { label: t.shortcuts.prevScramble, keys: ["Alt", "←"] },
    { label: t.shortcuts.toggleInspection, keys: ["Alt", "I"] },
    { label: t.shortcuts.toggleManualMode, keys: ["Alt", "M"] },
    { label: t.shortcuts.openFullTable, keys: ["Alt", "T"] },
    { label: t.shortcuts.openAnalytics, keys: ["Alt", "A"] },
    { label: t.shortcuts.toggleSidebar, keys: ["Alt", "S"] },
    { label: t.shortcuts.openShortcuts, keys: ["?"] },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t.shortcuts.title}</DialogTitle>
          <DialogDescription>{t.shortcuts.description}</DialogDescription>
        </DialogHeader>

        <ul className="divide-y divide-border-subtle/70">
          {items.map((item) => (
            <li
              key={item.label}
              className="flex items-center justify-between gap-4 py-2 text-xs"
            >
              <span className="text-fg-secondary">{item.label}</span>
              <span className="flex items-center gap-1 shrink-0">
                {item.keys.map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
