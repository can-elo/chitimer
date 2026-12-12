"use client";

import { create } from "zustand";
import { getWcaEvent, type WcaEventId } from "@/domain/events/wca-events";
import { togglePenalty } from "@/domain/solves/formatting";
import { computeSessionStats } from "@/domain/solves/stats";
import type {
  InputMethod,
  Penalty,
  Session,
  SessionStatsSummary,
  Solve,
} from "@/domain/solves/types";
import type { ImportedSessionBundle } from "@/domain/transfer/import-export";
import { scrambleQueue } from "@/infrastructure/scramble/scramble-queue";
import { storageRepository } from "@/infrastructure/storage/dexie-repository";
import {
  notifyLocalDataMutated,
  recordSessionTombstone,
  recordSolveTombstones,
} from "@/infrastructure/sync/tombstones";
import { useSettingsStore } from "./use-settings-store";

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface SessionStoreState {
  sessions: Session[];
  sessionCounts: Record<string, number>;
  activeSession: Session | null;
  /** Solves ordered chronologically (oldest -> newest). */
  solves: Solve[];
  stats: SessionStatsSummary;
  isLoadingSession: boolean;

  currentScramble: string;
  isScrambleLoading: boolean;
  scrambleError: string | null;
  canGoPreviousScramble: boolean;

  /** True while timer is actively running, inspecting, or arming (triggers Focus Mode). */
  isFocusMode: boolean;

  initializeWorkspace: (
    preferredSessionId: string | null,
    preferredEventId: WcaEventId
  ) => Promise<void>;
  selectSession: (sessionId: string) => Promise<void>;
  selectEvent: (eventId: WcaEventId) => Promise<void>;

  createSession: (name: string, eventId: WcaEventId) => Promise<Session>;
  renameSession: (sessionId: string, name: string) => Promise<void>;
  changeSessionEvent: (sessionId: string, eventId: WcaEventId) => Promise<void>;
  deleteSession: (sessionId: string) => Promise<void>;

  refreshScramble: (eventId: WcaEventId) => Promise<void>;
  previousScramble: (eventId: WcaEventId) => void;
  setCustomScramble: (eventId: WcaEventId, scramble: string) => void;

  recordSolve: (input: {
    eventId: WcaEventId;
    timeMs: number;
    penalty: Penalty;
    scramble: string;
    inputMethod: InputMethod;
    comment?: string;
  }) => Promise<Solve | null>;

  toggleSolvePenalty: (solveId: string, target: "+2" | "DNF") => Promise<void>;
  updateSolveComment: (solveId: string, comment: string) => Promise<void>;
  deleteSolve: (solveId: string) => Promise<void>;
  clearActiveSession: () => Promise<void>;

  importBundles: (
    bundles: ImportedSessionBundle[],
    mode: "merge" | "replace"
  ) => Promise<void>;
  loadAllDataForExport: () => Promise<{ sessions: Session[]; solves: Solve[] }>;

  setFocusMode: (active: boolean) => void;
}

const EMPTY_STATS = computeSessionStats([]);

let activeLoadSequence = 0;

export const useSessionStore = create<SessionStoreState>((set, get) => {
  async function activateSessionInternal(
    session: Session,
    allSessions: Session[],
    counts: Record<string, number>
  ): Promise<void> {
    const seq = ++activeLoadSequence;
    set({
      sessions: allSessions,
      sessionCounts: counts,
      activeSession: session,
      isLoadingSession: true,
      isScrambleLoading: true,
      scrambleError: null,
    });

    // Keep persisted settings aligned with active session & event
    useSettingsStore.getState().updateSettings({
      activeSessionId: session.id,
      activeEventId: session.eventId,
    });

    try {
      const solves = await storageRepository.listSolvesBySession(session.id);
      if (seq !== activeLoadSequence) return;

      set({
        activeSession: session,
        solves,
        stats: computeSessionStats(solves),
        sessionCounts: { ...counts, [session.id]: solves.length },
        isLoadingSession: false,
      });

      const scramble = await scrambleQueue.getCurrent(session.eventId);
      if (seq !== activeLoadSequence) return;

      set({
        currentScramble: scramble,
        isScrambleLoading: false,
        scrambleError: null,
        canGoPreviousScramble: scrambleQueue.canGoPrevious(session.eventId),
      });
    } catch (error) {
      if (seq !== activeLoadSequence) return;
      set({
        isLoadingSession: false,
        isScrambleLoading: false,
        scrambleError:
          error instanceof Error ? error.message : "Failed to load session",
      });
    }
  }

  return {
    sessions: [],
    sessionCounts: {},
    activeSession: null,
    solves: [],
    stats: EMPTY_STATS,
    isLoadingSession: true,

    currentScramble: "",
    isScrambleLoading: true,
    scrambleError: null,
    canGoPreviousScramble: false,

    isFocusMode: false,

    initializeWorkspace: async (preferredSessionId, preferredEventId) => {
      let sessions = await storageRepository.listSessions();
      let target: Session | undefined;

      if (preferredSessionId) {
        target = sessions.find((s) => s.id === preferredSessionId);
      }
      if (!target) {
        target = sessions.find((s) => s.eventId === preferredEventId);
      }
      if (!target) {
        target = await storageRepository.getOrCreateDefaultSession(
          preferredEventId
        );
        sessions = await storageRepository.listSessions();
      }

      const counts = await storageRepository.countSolvesBySession();
      await activateSessionInternal(target, sessions, counts);
    },

    selectSession: async (sessionId) => {
      const sessions = get().sessions;
      const target = sessions.find((s) => s.id === sessionId);
      if (!target) return;
      await activateSessionInternal(target, sessions, get().sessionCounts);
    },

    selectEvent: async (eventId) => {
      const current = get().activeSession;
      if (current && current.eventId === eventId) return;

      let sessions = get().sessions;
      let target = sessions.find((s) => s.eventId === eventId);
      if (!target) {
        target = await storageRepository.getOrCreateDefaultSession(eventId);
        sessions = await storageRepository.listSessions();
      }

      const counts = await storageRepository.countSolvesBySession();
      await activateSessionInternal(target, sessions, counts);
    },

    createSession: async (name, eventId) => {
      const sessions = get().sessions;
      const now = Date.now();
      const minOrder = sessions.reduce((m, s) => Math.min(m, s.order), 0);
      const event = getWcaEvent(eventId);
      const session: Session = {
        id: createId("session"),
        name: name.trim() || `${event.shortName} #${sessions.length + 1}`,
        eventId,
        createdAt: now,
        updatedAt: now,
        order: minOrder - 1,
      };

      await storageRepository.saveSession(session);
      const nextSessions = [session, ...sessions];
      const nextCounts = { ...get().sessionCounts, [session.id]: 0 };
      await activateSessionInternal(session, nextSessions, nextCounts);
      notifyLocalDataMutated();
      return session;
    },

    renameSession: async (sessionId, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const sessions = get().sessions;
      const existing = sessions.find((s) => s.id === sessionId);
      if (!existing) return;

      const updated: Session = {
        ...existing,
        name: trimmed,
        updatedAt: Date.now(),
      };
      await storageRepository.saveSession(updated);

      const nextSessions = sessions.map((s) =>
        s.id === sessionId ? updated : s
      );
      set({
        sessions: nextSessions,
        activeSession:
          get().activeSession?.id === sessionId ? updated : get().activeSession,
      });
      notifyLocalDataMutated();
    },

    changeSessionEvent: async (sessionId, eventId) => {
      const sessions = get().sessions;
      const existing = sessions.find((s) => s.id === sessionId);
      if (!existing || existing.eventId === eventId) return;

      const updated: Session = {
        ...existing,
        eventId,
        updatedAt: Date.now(),
      };
      await storageRepository.saveSession(updated);
      const nextSessions = sessions.map((s) =>
        s.id === sessionId ? updated : s
      );

      if (get().activeSession?.id === sessionId) {
        await activateSessionInternal(
          updated,
          nextSessions,
          get().sessionCounts
        );
      } else {
        set({ sessions: nextSessions });
      }
      notifyLocalDataMutated();
    },

    deleteSession: async (sessionId) => {
      const sessions = get().sessions;
      if (sessions.length <= 1) return;

      await storageRepository.deleteSession(sessionId);
      recordSessionTombstone(sessionId);
      const nextSessions = sessions.filter((s) => s.id !== sessionId);
      const nextCounts = { ...get().sessionCounts };
      delete nextCounts[sessionId];

      if (get().activeSession?.id === sessionId) {
        const fallback = nextSessions[0]!;
        await activateSessionInternal(fallback, nextSessions, nextCounts);
      } else {
        set({ sessions: nextSessions, sessionCounts: nextCounts });
      }
      notifyLocalDataMutated();
    },

    refreshScramble: async (eventId) => {
      set({ isScrambleLoading: true, scrambleError: null });
      try {
        const scramble = await scrambleQueue.next(eventId);
        set({
          currentScramble: scramble,
          isScrambleLoading: false,
          scrambleError: null,
          canGoPreviousScramble: scrambleQueue.canGoPrevious(eventId),
        });
      } catch (error) {
        set({
          isScrambleLoading: false,
          scrambleError:
            error instanceof Error
              ? error.message
              : "Failed to generate scramble",
        });
      }
    },

    previousScramble: (eventId) => {
      const prev = scrambleQueue.previous(eventId);
      if (!prev) return;
      set({
        currentScramble: prev,
        canGoPreviousScramble: scrambleQueue.canGoPrevious(eventId),
      });
    },

    setCustomScramble: (eventId, scramble) => {
      const cleaned = scrambleQueue.setCustomScramble(eventId, scramble);
      set({
        currentScramble: cleaned,
        isScrambleLoading: false,
        scrambleError: null,
        canGoPreviousScramble: scrambleQueue.canGoPrevious(eventId),
      });
    },

    recordSolve: async ({
      eventId,
      timeMs,
      penalty,
      scramble,
      inputMethod,
      comment,
    }) => {
      let session = get().activeSession;
      if (!session) {
        session = await storageRepository.getOrCreateDefaultSession(eventId);
      }

      const now = Date.now();
      const solve: Solve = {
        id: createId("solve"),
        sessionId: session.id,
        eventId: session.eventId,
        timeMs: Math.max(0, Math.floor(timeMs)),
        penalty,
        scramble,
        comment: comment?.trim() || undefined,
        inputMethod,
        createdAt: now,
        updatedAt: now,
      };

      const nextSolves = [...get().solves, solve];
      set({
        activeSession: session,
        solves: nextSolves,
        stats: computeSessionStats(nextSolves),
        sessionCounts: {
          ...get().sessionCounts,
          [session.id]: nextSolves.length,
        },
      });

      await storageRepository.addSolve(solve);
      notifyLocalDataMutated();
      void get().refreshScramble(session.eventId);
      return solve;
    },

    toggleSolvePenalty: async (solveId, target) => {
      const currentSolves = get().solves;
      const targetSolve = currentSolves.find((s) => s.id === solveId);
      if (!targetSolve) return;

      const nextPenalty = togglePenalty(targetSolve.penalty, target);
      const updatedAt = Date.now();
      const nextSolves = currentSolves.map((s) =>
        s.id === solveId ? { ...s, penalty: nextPenalty, updatedAt } : s
      );

      set({
        solves: nextSolves,
        stats: computeSessionStats(nextSolves),
      });

      await storageRepository.updateSolve(solveId, { penalty: nextPenalty });
      notifyLocalDataMutated();
    },

    updateSolveComment: async (solveId, comment) => {
      const trimmed = comment.trim();
      const updatedAt = Date.now();
      const nextSolves = get().solves.map((s) =>
        s.id === solveId
          ? { ...s, comment: trimmed || undefined, updatedAt }
          : s
      );

      set({ solves: nextSolves });
      await storageRepository.updateSolve(solveId, {
        comment: trimmed || undefined,
      });
      notifyLocalDataMutated();
    },

    deleteSolve: async (solveId) => {
      const active = get().activeSession;
      const nextSolves = get().solves.filter((s) => s.id !== solveId);
      set({
        solves: nextSolves,
        stats: computeSessionStats(nextSolves),
        sessionCounts: active
          ? { ...get().sessionCounts, [active.id]: nextSolves.length }
          : get().sessionCounts,
      });
      await storageRepository.deleteSolve(solveId);
      recordSolveTombstones([solveId]);
      notifyLocalDataMutated();
    },

    clearActiveSession: async () => {
      const session = get().activeSession;
      if (!session) return;
      const solveIds = get().solves.map((s) => s.id);
      set({
        solves: [],
        stats: EMPTY_STATS,
        sessionCounts: { ...get().sessionCounts, [session.id]: 0 },
      });
      await storageRepository.clearSessionSolves(session.id);
      recordSolveTombstones(solveIds);
      notifyLocalDataMutated();
    },

    importBundles: async (bundles, mode) => {
      if (bundles.length === 0) return;

      // Avoid session ID collisions on merge by remapping any colliding IDs
      const existingIds = new Set(get().sessions.map((s) => s.id));
      const normalizedBundles: ImportedSessionBundle[] = bundles.map((b) => {
        if (mode === "merge" && existingIds.has(b.session.id)) {
          const newSessionId = createId("session");
          return {
            session: { ...b.session, id: newSessionId },
            solves: b.solves.map((s) => ({
              ...s,
              id: createId("solve"),
              sessionId: newSessionId,
            })),
          };
        }
        return b;
      });

      const allSessions = await storageRepository.importBundles(
        normalizedBundles,
        mode
      );
      const counts = await storageRepository.countSolvesBySession();
      const firstImported = normalizedBundles[0]?.session;
      const target =
        (firstImported &&
          allSessions.find((s) => s.id === firstImported.id)) ??
        allSessions[0];

      if (target) {
        await activateSessionInternal(target, allSessions, counts);
      }
      notifyLocalDataMutated();
    },

    loadAllDataForExport: async () => {
      const [sessions, solves] = await Promise.all([
        storageRepository.listSessions(),
        storageRepository.listAllSolves(),
      ]);
      return { sessions, solves };
    },

    setFocusMode: (active) => {
      if (get().isFocusMode !== active) {
        set({ isFocusMode: active });
      }
    },
  };
});
