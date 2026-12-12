import type { SyncTombstones } from "@/domain/sync/merge";

const TOMBSTONES_KEY = "chitimer.sync-tombstones.v1";

const EMPTY_TOMBSTONES: SyncTombstones = {
  sessions: {},
  solves: {},
};

export function loadSyncTombstones(): SyncTombstones {
  if (typeof window === "undefined") return EMPTY_TOMBSTONES;
  try {
    const raw = window.localStorage.getItem(TOMBSTONES_KEY);
    if (!raw) return EMPTY_TOMBSTONES;
    const parsed = JSON.parse(raw) as Partial<SyncTombstones>;
    return {
      sessions: parsed.sessions && typeof parsed.sessions === "object" ? parsed.sessions : {},
      solves: parsed.solves && typeof parsed.solves === "object" ? parsed.solves : {},
    };
  } catch {
    return EMPTY_TOMBSTONES;
  }
}

function saveSyncTombstones(tombstones: SyncTombstones): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOMBSTONES_KEY, JSON.stringify(tombstones));
  } catch {
    // Ignore private mode / quota limits
  }
}

export function recordSessionTombstone(sessionId: string): void {
  const current = loadSyncTombstones();
  current.sessions[sessionId] = Date.now();
  saveSyncTombstones(current);
}

export function recordSolveTombstones(solveIds: readonly string[]): void {
  if (solveIds.length === 0) return;
  const current = loadSyncTombstones();
  const now = Date.now();
  for (const id of solveIds) {
    current.solves[id] = now;
  }
  saveSyncTombstones(current);
}

export function clearSyncTombstones(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOMBSTONES_KEY);
  } catch {
    // Ignore
  }
}

type MutationListener = () => void;
let mutationListener: MutationListener | null = null;

export function registerSyncMutationListener(listener: MutationListener): void {
  mutationListener = listener;
}

export function notifyLocalDataMutated(): void {
  mutationListener?.();
}
