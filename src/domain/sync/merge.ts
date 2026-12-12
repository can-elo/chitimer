import type { Session, Solve } from "@/domain/solves/types";

export interface SyncTombstones {
  sessions: Record<string, number>;
  solves: Record<string, number>;
}

export interface SyncPayload {
  sessions: Session[];
  solves: Solve[];
  tombstones: SyncTombstones;
}

export interface MergedSyncResult {
  sessions: Session[];
  solves: Solve[];
}

/**
 * Remaps generic guest default session IDs ("default-333") into user-scoped IDs
 * before syncing to a shared PostgreSQL database so multiple users never collide on PKs.
 */
export function scopeGuestDefaultIdsForUser(
  sessions: readonly Session[],
  solves: readonly Solve[],
  userId: string
): { sessions: Session[]; solves: Solve[]; idMap: Map<string, string> } {
  const idMap = new Map<string, string>();
  const prefix = `${userId}:`;

  const scopedSessions = sessions.map((session) => {
    if (session.id.startsWith("default-") && !session.id.startsWith(prefix)) {
      const nextId = `${prefix}${session.id}`;
      idMap.set(session.id, nextId);
      return { ...session, id: nextId };
    }
    return session;
  });

  const scopedSolves = solves.map((solve) => {
    const mappedSessionId = idMap.get(solve.sessionId);
    if (!mappedSessionId) return solve;
    return { ...solve, sessionId: mappedSessionId };
  });

  return { sessions: scopedSessions, solves: scopedSolves, idMap };
}

/**
 * Deterministic Last-Write-Wins (LWW) two-way merge between local IndexedDB state
 * and remote PostgreSQL state, honoring deletion tombstones.
 */
export function mergeSyncState(
  local: SyncPayload,
  remote: SyncPayload
): MergedSyncResult {
  const mergedSessionTombstones: Record<string, number> = {
    ...remote.tombstones.sessions,
  };
  for (const [id, ts] of Object.entries(local.tombstones.sessions)) {
    mergedSessionTombstones[id] = Math.max(
      mergedSessionTombstones[id] ?? 0,
      ts
    );
  }

  const mergedSolveTombstones: Record<string, number> = {
    ...remote.tombstones.solves,
  };
  for (const [id, ts] of Object.entries(local.tombstones.solves)) {
    mergedSolveTombstones[id] = Math.max(mergedSolveTombstones[id] ?? 0, ts);
  }

  // Merge sessions
  const sessionMap = new Map<string, Session>();
  for (const s of [...remote.sessions, ...local.sessions]) {
    const deletedAt = mergedSessionTombstones[s.id] ?? 0;
    if (deletedAt >= s.updatedAt) continue;

    const existing = sessionMap.get(s.id);
    if (!existing || s.updatedAt > existing.updatedAt) {
      sessionMap.set(s.id, s);
    }
  }

  const survivingSessionIds = new Set(sessionMap.keys());

  // Merge solves (drop solves belonging to deleted sessions)
  const solveMap = new Map<string, Solve>();
  for (const solve of [...remote.solves, ...local.solves]) {
    if (!survivingSessionIds.has(solve.sessionId)) continue;
    const deletedAt = mergedSolveTombstones[solve.id] ?? 0;
    if (deletedAt >= solve.updatedAt) continue;

    const existing = solveMap.get(solve.id);
    if (!existing || solve.updatedAt > existing.updatedAt) {
      solveMap.set(solve.id, solve);
    }
  }

  const sessions = [...sessionMap.values()].sort((a, b) => a.order - b.order);
  const solves = [...solveMap.values()].sort(
    (a, b) => a.createdAt - b.createdAt
  );

  return { sessions, solves };
}
