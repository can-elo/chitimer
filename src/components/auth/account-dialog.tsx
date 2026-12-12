"use client";

import * as React from "react";
import {
  Cloud,
  CloudOff,
  HardDrive,
  LogOut,
  RefreshCw,
  Terminal,
} from "lucide-react";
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
import { useCloudStore } from "@/store/use-cloud-store";
import { useSessionStore } from "@/store/use-session-store";
import { useSettingsStore } from "@/store/use-settings-store";

interface AccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AccountDialog({ open, onOpenChange }: AccountDialogProps) {
  const t = useTranslation();
  const locale = useSettingsStore((s) => s.locale);

  const sessions = useSessionStore((s) => s.sessions);
  const sessionCounts = useSessionStore((s) => s.sessionCounts);

  const cloudReady = useCloudStore((s) => s.cloudReady);
  const providers = useCloudStore((s) => s.providers);
  const user = useCloudStore((s) => s.user);
  const syncStatus = useCloudStore((s) => s.syncStatus);
  const lastSyncedAt = useCloudStore((s) => s.lastSyncedAt);
  const syncError = useCloudStore((s) => s.syncError);
  const syncNow = useCloudStore((s) => s.syncNow);
  const signInWithProvider = useCloudStore((s) => s.signInWithProvider);
  const signOutAccount = useCloudStore((s) => s.signOutAccount);

  const totalLocalSolves = React.useMemo(
    () =>
      Object.values(sessionCounts).reduce((acc, count) => acc + count, 0),
    [sessionCounts]
  );

  const formattedLastSync = lastSyncedAt
    ? new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-US", {
        timeStyle: "short",
        dateStyle: "medium",
      }).format(new Date(lastSyncedAt))
    : "—";

  const statusText = (() => {
    switch (syncStatus) {
      case "synced":
        return t.account.statusSynced;
      case "syncing":
        return t.account.statusSyncing;
      case "offline":
        return t.account.statusOffline;
      case "error":
        return t.account.statusError;
      default:
        return t.account.statusGuest;
    }
  })();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t.account.title}</DialogTitle>
          <DialogDescription>{t.account.description}</DialogDescription>
        </DialogHeader>

        {user ? (
          <div className="space-y-4">
            {/* Signed-in User Card */}
            <div className="flex items-center gap-3 rounded-md border border-border-subtle bg-canvas p-3">
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.image}
                  alt={user.name ?? "User"}
                  className="h-9 w-9 rounded-full border border-border-subtle object-cover shrink-0"
                />
              ) : (
                <div className="h-9 w-9 rounded-full border border-border-strong bg-elevated flex items-center justify-center font-mono text-xs font-semibold text-fg-primary shrink-0">
                  {(user.name ?? user.email ?? "U").slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-fg-muted">
                  {t.account.signedInAs}
                </p>
                <p className="text-xs font-medium text-fg-primary truncate">
                  {user.name ?? user.email}
                </p>
                {user.name && user.email && (
                  <p className="text-[11px] text-fg-muted truncate">
                    {user.email}
                  </p>
                )}
              </div>
            </div>

            {/* Sync Status Details */}
            <div className="rounded-md border border-border-subtle bg-canvas p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-fg-secondary">
                  {t.account.syncStatusLabel}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 font-mono text-[11px] font-medium",
                    syncStatus === "synced" && "text-[var(--timer-ready)]",
                    syncStatus === "offline" && "text-[var(--timer-warn)]",
                    syncStatus === "error" && "text-[var(--timer-danger)]",
                    syncStatus === "syncing" && "text-fg-primary"
                  )}
                >
                  {syncStatus === "offline" ? (
                    <CloudOff className="h-3.5 w-3.5" />
                  ) : (
                    <Cloud className="h-3.5 w-3.5" />
                  )}
                  {statusText}
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className="text-fg-muted">{t.account.lastSynced}</span>
                <span className="font-mono text-fg-secondary">
                  {formattedLastSync}
                </span>
              </div>

              {syncError && (
                <p className="text-[11px] text-[var(--timer-danger)] pt-1 border-t border-border-subtle">
                  {syncError}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-1">
              <Button
                size="sm"
                variant="secondary"
                disabled={syncStatus === "syncing"}
                onClick={() => void syncNow()}
              >
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5",
                    syncStatus === "syncing" && "animate-spin"
                  )}
                />
                {t.account.syncNow}
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => void signOutAccount()}
              >
                <LogOut className="h-3.5 w-3.5" />
                {t.account.signOut}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Local Guest Status Card */}
            <div className="rounded-md border border-border-subtle bg-canvas p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <HardDrive className="h-4 w-4 text-fg-secondary" />
                  <span className="text-xs font-medium text-fg-primary">
                    {t.account.guestHeadline}
                  </span>
                </div>
                <span className="rounded border border-border-strong bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-fg-secondary">
                  {t.account.guestBadge}
                </span>
              </div>

              <p className="text-[11px] text-fg-muted leading-relaxed">
                {t.account.guestSummary}
              </p>

              <div className="flex items-center justify-between pt-1 border-t border-border-subtle/70 text-[11px] font-mono tabular-nums text-fg-secondary">
                <span>
                  {sessions.length} {t.transfer.sessionsFound.toLowerCase()} ·{" "}
                  {totalLocalSolves} {t.sidebar.solvesCount}
                </span>
                <span className="text-fg-muted">IndexedDB</span>
              </div>
            </div>

            {cloudReady ? (
              <div className="space-y-2.5">
                <p className="text-[11px] text-fg-secondary leading-relaxed">
                  {t.account.migrationNotice}
                </p>

                <div className="space-y-2">
                  {providers.github && (
                    <Button
                      variant="default"
                      className="w-full h-9"
                      onClick={() => void signInWithProvider("github")}
                    >
                      {t.account.continueGithub}
                    </Button>
                  )}
                  {providers.google && (
                    <Button
                      variant="secondary"
                      className="w-full h-9"
                      onClick={() => void signInWithProvider("google")}
                    >
                      {t.account.continueGoogle}
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-md border border-border-subtle bg-elevated/50 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-fg-primary">
                  <Terminal className="h-3.5 w-3.5 text-fg-secondary" />
                  <span>{t.account.selfHostTitle}</span>
                </div>
                <p className="text-[11px] text-fg-muted leading-relaxed">
                  {t.account.selfHostHint}
                </p>
                <pre className="rounded border border-border-subtle bg-canvas p-2 font-mono text-[10px] text-fg-secondary overflow-x-auto leading-relaxed">
{`docker compose up -d
cp .env.example .env.local
npm run db:push`}
                </pre>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
