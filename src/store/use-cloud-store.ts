"use client";

import { create } from "zustand";
import { signIn, signOut } from "next-auth/react";
import type { Session, Solve } from "@/domain/solves/types";
import { storageRepository } from "@/infrastructure/storage/dexie-repository";
import {
  clearSyncTombstones,
  loadSyncTombstones,
  registerSyncMutationListener,
} from "@/infrastructure/sync/tombstones";
import { useSessionStore } from "./use-session-store";
import { useSettingsStore } from "./use-settings-store";

export interface CloudUser {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
}

export type CloudSyncStatus =
  | "guest"
  | "idle"
  | "syncing"
  | "synced"
  | "offline"
  | "error";

interface CloudStatusResponse {
  cloudReady: boolean;
  databaseConfigured: boolean;
  providers: {
    github: boolean;
    google: boolean;
  };
  user: CloudUser | null;
}

interface SyncApiResponse {
  syncedAt: number;
  sessions: Session[];
  solves: Solve[];
}

interface CloudStoreState {
  checked: boolean;
  cloudReady: boolean;
  databaseConfigured: boolean;
  providers: { github: boolean; google: boolean };
  user: CloudUser | null;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: number | null;
  syncError: string | null;

  checkStatus: () => Promise<void>;
  syncNow: () => Promise<void>;
  scheduleSync: () => void;
  signInWithProvider: (provider: "github" | "google") => Promise<void>;
  signOutAccount: () => Promise<void>;
}

let syncDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let syncInFlight = false;

export const useCloudStore = create<CloudStoreState>((set, get) => {
  registerSyncMutationListener(() => {
    get().scheduleSync();
  });

  return {
  checked: false,
  cloudReady: false,
  databaseConfigured: false,
  providers: { github: false, google: false },
  user: null,
  syncStatus: "guest",
  lastSyncedAt: null,
  syncError: null,

  checkStatus: async () => {
    try {
      const res = await fetch("/api/sync/status", { cache: "no-store" });
      if (!res.ok) {
        set({ checked: true, syncStatus: "guest" });
        return;
      }
      const data = (await res.json()) as CloudStatusResponse;
      const isSignedIn = Boolean(data.user?.id);
      set({
        checked: true,
        cloudReady: data.cloudReady,
        databaseConfigured: data.databaseConfigured,
        providers: data.providers,
        user: data.user,
        syncStatus: isSignedIn ? "idle" : "guest",
        syncError: null,
      });

      if (isSignedIn) {
        await get().syncNow();
      }
    } catch {
      set({
        checked: true,
        syncStatus: get().user ? "offline" : "guest",
      });
    }
  },

  syncNow: async () => {
    const { user, cloudReady } = get();
    if (!user || !cloudReady || syncInFlight) return;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      set({ syncStatus: "offline" });
      return;
    }

    syncInFlight = true;
    set({ syncStatus: "syncing", syncError: null });

    try {
      const [localSessions, localSolves] = await Promise.all([
        storageRepository.listSessions(),
        storageRepository.listAllSolves(),
      ]);
      const tombstones = loadSyncTombstones();

      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessions: localSessions,
          solves: localSolves,
          tombstones,
        }),
      });

      if (res.status === 401) {
        set({ user: null, syncStatus: "guest", syncError: null });
        return;
      }

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errBody.error ?? `Sync failed (${res.status})`);
      }

      const data = (await res.json()) as SyncApiResponse;
      await storageRepository.replaceAllFromSync(data.sessions, data.solves);
      clearSyncTombstones();

      // Reload active session from updated IndexedDB snapshot
      const settings = useSettingsStore.getState();
      await useSessionStore
        .getState()
        .initializeWorkspace(settings.activeSessionId, settings.activeEventId);

      set({
        syncStatus: "synced",
        lastSyncedAt: data.syncedAt,
        syncError: null,
      });
    } catch (error) {
      set({
        syncStatus:
          typeof navigator !== "undefined" && !navigator.onLine
            ? "offline"
            : "error",
        syncError: error instanceof Error ? error.message : "Sync failed",
      });
    } finally {
      syncInFlight = false;
    }
  },

  scheduleSync: () => {
    const { user, cloudReady } = get();
    if (!user || !cloudReady) return;
    if (syncDebounceTimer) {
      clearTimeout(syncDebounceTimer);
    }
    syncDebounceTimer = setTimeout(() => {
      syncDebounceTimer = null;
      void get().syncNow();
    }, 1500);
  },

  signInWithProvider: async (provider) => {
    await signIn(provider, { callbackUrl: "/" });
  },

  signOutAccount: async () => {
    if (syncDebounceTimer) {
      clearTimeout(syncDebounceTimer);
      syncDebounceTimer = null;
    }
    await signOut({ callbackUrl: "/" });
  },
  };
});
