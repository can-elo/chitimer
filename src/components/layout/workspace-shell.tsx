"use client";

import * as React from "react";
import type { WcaEventId } from "@/domain/events/wca-events";
import type { Solve } from "@/domain/solves/types";
import { AnalyticsDialog } from "@/components/analytics/analytics-dialog";
import { AccountDialog } from "@/components/auth/account-dialog";
import { HardwareStatusPill } from "@/components/hardware/hardware-status-pill";
import { Sidebar } from "@/components/layout/sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { TwistyPreview } from "@/components/scramble-preview/twisty-preview";
import { SessionManagerDialog } from "@/components/sessions/session-manager-dialog";
import { SettingsDialog } from "@/components/settings/settings-dialog";
import { ShortcutsDialog } from "@/components/settings/shortcuts-dialog";
import { SolveDetailDialog } from "@/components/solves/solve-detail-dialog";
import { SolveTableDialog } from "@/components/solves/solve-table-dialog";
import { ManualInputStage } from "@/components/timer/manual-input-stage";
import { ScrambleBar } from "@/components/timer/scramble-bar";
import { TimerStage } from "@/components/timer/timer-stage";
import { ImportExportDialog } from "@/components/transfer/import-export-dialog";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ACCOUNTS_ENABLED } from "@/lib/feature-flags";
import { cn } from "@/lib/cn";
import { useCloudStore } from "@/store/use-cloud-store";
import { useSessionStore } from "@/store/use-session-store";
import { useSettingsStore } from "@/store/use-settings-store";

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export function WorkspaceShell() {
  const hydrated = useSettingsStore((s) => s.hydrated);
  const hydrate = useSettingsStore((s) => s.hydrate);
  const activeEventId = useSettingsStore((s) => s.activeEventId);
  const activeSessionId = useSettingsStore((s) => s.activeSessionId);
  const entryMode = useSettingsStore((s) => s.entryMode);
  const sidebarOpen = useSettingsStore((s) => s.sidebarOpen);
  const sidebarSide = useSettingsStore((s) => s.sidebarSide);
  const sidebarWidthPx = useSettingsStore((s) => s.sidebarWidthPx);
  const showScramblePreview = useSettingsStore((s) => s.showScramblePreview);
  const cornerWidgetPosition = useSettingsStore((s) => s.cornerWidgetPosition);
  const bgImageSource = useSettingsStore((s) => s.bgImageSource);
  const bgImageUrl = useSettingsStore((s) => s.bgImageUrl);
  const uploadedWallpaperDataUrl = useSettingsStore(
    (s) => s.uploadedWallpaperDataUrl
  );
  const bgImageOpacity = useSettingsStore((s) => s.bgImageOpacity);
  const bgImageBlur = useSettingsStore((s) => s.bgImageBlur);
  const inspectionEnabled = useSettingsStore((s) => s.inspectionEnabled);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const solves = useSessionStore((s) => s.solves);
  const currentScramble = useSessionStore((s) => s.currentScramble);
  const isFocusMode = useSessionStore((s) => s.isFocusMode);
  const initializeWorkspace = useSessionStore((s) => s.initializeWorkspace);
  const selectEvent = useSessionStore((s) => s.selectEvent);
  const refreshScramble = useSessionStore((s) => s.refreshScramble);
  const previousScramble = useSessionStore((s) => s.previousScramble);
  const toggleSolvePenalty = useSessionStore((s) => s.toggleSolvePenalty);
  const deleteSolve = useSessionStore((s) => s.deleteSolve);
  const checkCloudStatus = useCloudStore((s) => s.checkStatus);
  const syncNow = useCloudStore((s) => s.syncNow);

  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);
  const [scrambleEditOpen, setScrambleEditOpen] = React.useState(false);
  const [sessionManagerOpen, setSessionManagerOpen] = React.useState(false);
  const [fullTableOpen, setFullTableOpen] = React.useState(false);
  const [analyticsOpen, setAnalyticsOpen] = React.useState(false);
  const [importExportOpen, setImportExportOpen] = React.useState(false);
  const [accountOpen, setAccountOpen] = React.useState(false);
  const [selectedSolveId, setSelectedSolveId] = React.useState<string | null>(
    null
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);
  const initializedRef = React.useRef(false);

  // Hydrate persisted UI settings once on client mount
  React.useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Initialize IndexedDB sessions & active session once after settings hydration
  React.useEffect(() => {
    if (!hydrated || initializedRef.current) return;
    initializedRef.current = true;
    void initializeWorkspace(activeSessionId, activeEventId).then(() => {
      if (ACCOUNTS_ENABLED) {
        void checkCloudStatus();
      }
    });
  }, [
    hydrated,
    activeSessionId,
    activeEventId,
    initializeWorkspace,
    checkCloudStatus,
  ]);

  // Trigger background sync automatically when connectivity returns
  React.useEffect(() => {
    if (!ACCOUNTS_ENABLED) return;
    const onOnline = () => {
      void syncNow();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [syncNow]);

  // Close mobile drawer automatically when resizing to desktop breakpoint
  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setMobileSidebarOpen(false);
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const isAnyDialogOpen =
    settingsOpen ||
    shortcutsOpen ||
    scrambleEditOpen ||
    sessionManagerOpen ||
    fullTableOpen ||
    analyticsOpen ||
    importExportOpen ||
    accountOpen ||
    selectedSolveId !== null ||
    mobileSidebarOpen;

  // Global keyboard-first workspace shortcuts
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isFocusMode || isAnyDialogOpen || isEditableElement(e.target)) {
        return;
      }

      if (e.key === "?" && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }

      if (!e.altKey || e.ctrlKey || e.metaKey) return;

      const latest = solves.length > 0 ? solves[solves.length - 1] : null;
      const lower = e.key.toLowerCase();

      if (lower === "2" && latest) {
        e.preventDefault();
        void toggleSolvePenalty(latest.id, "+2");
      } else if (lower === "d" && latest) {
        e.preventDefault();
        void toggleSolvePenalty(latest.id, "DNF");
      } else if (e.key === "Backspace" && latest) {
        e.preventDefault();
        void deleteSolve(latest.id);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        void refreshScramble(activeEventId);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        previousScramble(activeEventId);
      } else if (lower === "i") {
        e.preventDefault();
        updateSettings({ inspectionEnabled: !inspectionEnabled });
      } else if (lower === "m") {
        e.preventDefault();
        updateSettings({
          entryMode: entryMode === "manual" ? "timer" : "manual",
        });
      } else if (lower === "t") {
        e.preventDefault();
        setFullTableOpen(true);
      } else if (lower === "a") {
        e.preventDefault();
        setAnalyticsOpen(true);
      } else if (lower === "s") {
        e.preventDefault();
        updateSettings({ sidebarOpen: !sidebarOpen });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeEventId,
    deleteSolve,
    entryMode,
    inspectionEnabled,
    isAnyDialogOpen,
    isFocusMode,
    previousScramble,
    refreshScramble,
    sidebarOpen,
    solves,
    toggleSolvePenalty,
    updateSettings,
  ]);

  const handleEventChange = (eventId: WcaEventId) => {
    void selectEvent(eventId);
  };

  const handleSelectSolve = (solve: Solve) => {
    setSelectedSolveId(solve.id);
    setMobileSidebarOpen(false);
  };

  const activeWallpaperUrl =
    bgImageSource === "upload"
      ? uploadedWallpaperDataUrl
      : bgImageSource === "url" && bgImageUrl.trim()
        ? bgImageUrl.trim()
        : null;

  const cornerHorizontalStyle: React.CSSProperties =
    cornerWidgetPosition === "bottom-left"
      ? {
          left:
            sidebarOpen && sidebarSide === "left"
              ? `${sidebarWidthPx + 16}px`
              : "16px",
        }
      : {
          right:
            sidebarOpen && sidebarSide === "right"
              ? `${sidebarWidthPx + 16}px`
              : "16px",
        };

  return (
    <TooltipProvider>
      <div className="relative flex h-dvh w-screen flex-col overflow-hidden bg-canvas text-fg-primary">
        {/* Optional Full-Bleed Background Wallpaper Layer */}
        {activeWallpaperUrl && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeWallpaperUrl}
              alt=""
              style={{
                opacity: bgImageOpacity / 100,
                filter: bgImageBlur > 0 ? `blur(${bgImageBlur}px)` : undefined,
                transform: bgImageBlur > 0 ? "scale(1.04)" : undefined,
              }}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        {/* Top Bar */}
        <TopBar
          onEventChange={handleEventChange}
          onOpenAnalytics={() => setAnalyticsOpen(true)}
          onOpenImportExport={() => setImportExportOpen(true)}
          onOpenAccount={() => setAccountOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onToggleMobileSidebar={() => setMobileSidebarOpen((v) => !v)}
          className={cn(
            "relative z-30 transition-opacity duration-100",
            isFocusMode && "opacity-0 pointer-events-none"
          )}
        />

        {/* Workspace Body */}
        <div className="relative z-10 flex flex-1 min-h-0 overflow-hidden">
          {/* Desktop Collapsible & Mouse-Resizable Sidebar */}
          {sidebarOpen && (
            <div
              className={cn(
                "hidden lg:block absolute inset-y-0 z-20 h-full transition-opacity duration-100",
                sidebarSide === "right" ? "right-0" : "left-0",
                isFocusMode && "opacity-0 pointer-events-none"
              )}
            >
              <Sidebar
                resizable
                onSelectSolve={handleSelectSolve}
                onOpenSessionManager={() => setSessionManagerOpen(true)}
                onOpenFullTable={() => setFullTableOpen(true)}
                className={cn(
                  sidebarSide === "right" && "border-r-0 border-l"
                )}
              />
            </div>
          )}

          {/* Mobile Drawer Sidebar */}
          {mobileSidebarOpen && (
            <div className="fixed inset-0 z-40 flex lg:hidden">
              <div
                className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
                onClick={() => setMobileSidebarOpen(false)}
              />
              <div className="relative z-10 h-full">
                <Sidebar
                  onSelectSolve={handleSelectSolve}
                  onOpenSessionManager={() => {
                    setMobileSidebarOpen(false);
                    setSessionManagerOpen(true);
                  }}
                  onOpenFullTable={() => {
                    setMobileSidebarOpen(false);
                    setFullTableOpen(true);
                  }}
                  onCloseMobile={() => setMobileSidebarOpen(false)}
                  className="w-72 shadow-2xl"
                />
              </div>
            </div>
          )}

          {/* Main Central Stage (always full-width so clock is dead-center whether sidebar is open or closed) */}
          <main className="relative flex flex-1 flex-col w-full min-w-0 overflow-hidden bg-transparent">
            {/* Scramble Header */}
            <div
              style={
                sidebarOpen
                  ? {
                      paddingLeft: "min(20vw, 280px)",
                      paddingRight: "min(20vw, 280px)",
                    }
                  : undefined
              }
              className={cn(
                "shrink-0 transition-opacity duration-100 max-lg:!px-0",
                isFocusMode && "opacity-0 pointer-events-none"
              )}
            >
              <ScrambleBar
                eventId={activeEventId}
                onEditOpenChange={setScrambleEditOpen}
              />
              <HardwareStatusPill />
            </div>

            {/* Interactive Timer or Manual Entry Canvas */}
            {entryMode === "manual" ? (
              <ManualInputStage onOpenSolveDetail={handleSelectSolve} />
            ) : (
              <TimerStage
                key={activeEventId}
                isInteractionBlocked={isAnyDialogOpen}
                onOpenSolveDetail={handleSelectSolve}
              />
            )}

            {/* Corner Modular Scramble / Mini-Trend Panel (Mouse-Resizable) */}
            {showScramblePreview && (
              <div
                style={cornerHorizontalStyle}
                className={cn(
                  "hidden sm:block absolute bottom-4 z-10 transition-opacity duration-100",
                  isFocusMode && "opacity-0 pointer-events-none"
                )}
              >
                <TwistyPreview
                  eventId={activeEventId}
                  scramble={currentScramble}
                  onOpenAnalytics={() => setAnalyticsOpen(true)}
                />
              </div>
            )}
          </main>
        </div>

        {/* Dialogs */}
        <SessionManagerDialog
          open={sessionManagerOpen}
          onOpenChange={setSessionManagerOpen}
        />
        <SolveTableDialog
          open={fullTableOpen}
          onOpenChange={setFullTableOpen}
          onSelectSolve={(solve) => {
            setSelectedSolveId(solve.id);
          }}
        />
        <AnalyticsDialog
          open={analyticsOpen}
          onOpenChange={setAnalyticsOpen}
        />
        <ImportExportDialog
          open={importExportOpen}
          onOpenChange={setImportExportOpen}
        />
        {ACCOUNTS_ENABLED && (
          <AccountDialog open={accountOpen} onOpenChange={setAccountOpen} />
        )}
        <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
        <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
        <SolveDetailDialog
          solveId={selectedSolveId}
          onClose={() => setSelectedSolveId(null)}
        />
      </div>
    </TooltipProvider>
  );
}
