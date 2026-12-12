"use client";

import * as React from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import {
  getWcaEvent,
  WCA_EVENTS,
  type WcaEventId,
} from "@/domain/events/wca-events";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslation } from "@/i18n/use-translation";
import { cn } from "@/lib/cn";
import { useSessionStore } from "@/store/use-session-store";

interface SessionManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SessionManagerDialog({
  open,
  onOpenChange,
}: SessionManagerDialogProps) {
  const t = useTranslation();
  const sessions = useSessionStore((s) => s.sessions);
  const sessionCounts = useSessionStore((s) => s.sessionCounts);
  const activeSession = useSessionStore((s) => s.activeSession);
  const selectSession = useSessionStore((s) => s.selectSession);
  const createSession = useSessionStore((s) => s.createSession);
  const renameSession = useSessionStore((s) => s.renameSession);
  const changeSessionEvent = useSessionStore((s) => s.changeSessionEvent);
  const deleteSession = useSessionStore((s) => s.deleteSession);

  const [newName, setNewName] = React.useState("");
  const [newEventId, setNewEventId] = React.useState<WcaEventId>(
    activeSession?.eventId ?? "333"
  );
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingName, setEditingName] = React.useState("");
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(
    null
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createSession(newName, newEventId);
    setNewName("");
  };

  const handleSaveRename = async (sessionId: string) => {
    if (editingName.trim()) {
      await renameSession(sessionId, editingName.trim());
    }
    setEditingId(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.sessions.title}</DialogTitle>
          <DialogDescription>{t.sessions.description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Create Session Form */}
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="rounded-md border border-border-subtle bg-canvas p-3 space-y-2.5"
          >
            <p className="text-[11px] font-medium text-fg-secondary">
              {t.sessions.createTitle}
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t.sessions.namePlaceholder}
                className="flex-1 h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-xs text-fg-primary placeholder:text-fg-muted focus:border-border-strong focus:outline-none"
              />
              <Select
                value={newEventId}
                onValueChange={(v) => setNewEventId(v as WcaEventId)}
              >
                <SelectTrigger className="w-full sm:w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WCA_EVENTS.map((ev) => (
                    <SelectItem key={ev.id} value={ev.id}>
                      {ev.shortName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="submit" variant="default" className="shrink-0">
                <Plus className="h-3.5 w-3.5" />
                {t.sessions.createButton}
              </Button>
            </div>
          </form>

          {/* Existing Sessions List */}
          <ul className="divide-y divide-border-subtle/70 max-h-72 overflow-y-auto pr-1">
            {sessions.map((session) => {
              const isActive = activeSession?.id === session.id;
              const isEditing = editingId === session.id;
              const isConfirmingDelete = confirmDeleteId === session.id;
              const count = sessionCounts[session.id] ?? 0;
              const ev = getWcaEvent(session.eventId);

              return (
                <li key={session.id} className="py-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSaveRename(session.id);
                          }}
                          className="flex items-center gap-1.5 flex-1"
                        >
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            placeholder={t.sessions.renamePlaceholder}
                            autoFocus
                            className="h-7 flex-1 rounded border border-border-strong bg-canvas px-2 text-xs text-fg-primary focus:outline-none"
                          />
                          <Button size="icon" variant="secondary" type="submit" className="h-7 w-7">
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            void selectSession(session.id);
                            onOpenChange(false);
                          }}
                          className="flex items-center gap-2 min-w-0 text-left group cursor-pointer"
                        >
                          <span
                            className={cn(
                              "text-xs font-medium truncate group-hover:underline",
                              isActive ? "text-fg-primary" : "text-fg-secondary"
                            )}
                          >
                            {session.name}
                          </span>
                          {isActive && (
                            <span className="rounded border border-border-strong bg-elevated px-1.5 py-0.5 text-[10px] font-medium text-fg-primary shrink-0">
                              {t.sessions.activeBadge}
                            </span>
                          )}
                          <span className="font-mono tabular-nums text-[11px] text-fg-muted shrink-0">
                            ({count})
                          </span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Select
                        value={session.eventId}
                        onValueChange={(v) =>
                          void changeSessionEvent(session.id, v as WcaEventId)
                        }
                      >
                        <SelectTrigger
                          aria-label={`${ev.name} event`}
                          className="h-7 w-24 text-[11px] font-mono"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {WCA_EVENTS.map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                              {item.shortName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={t.common.edit}
                        onClick={() => {
                          setEditingId(session.id);
                          setEditingName(session.name);
                        }}
                        className="h-7 w-7"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={t.common.delete}
                        disabled={sessions.length <= 1}
                        title={
                          sessions.length <= 1
                            ? t.sessions.cannotDeleteLast
                            : t.common.delete
                        }
                        onClick={() =>
                          setConfirmDeleteId(
                            isConfirmingDelete ? null : session.id
                          )
                        }
                        className="h-7 w-7 text-fg-muted hover:text-[var(--timer-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  {isConfirmingDelete && (
                    <div className="flex items-center justify-between rounded border border-[var(--timer-danger)]/30 bg-[var(--timer-danger)]/5 px-2.5 py-1.5">
                      <span className="text-[11px] text-fg-primary">
                        {t.sessions.deleteConfirm}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          {t.common.cancel}
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => {
                            void deleteSession(session.id);
                            setConfirmDeleteId(null);
                          }}
                        >
                          {t.common.confirm}
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
