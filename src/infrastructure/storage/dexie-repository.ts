import { getWcaEvent, type WcaEventId } from "@/domain/events/wca-events";
import type { Session, Solve } from "@/domain/solves/types";
import type { ImportedSessionBundle } from "@/domain/transfer/import-export";
import { getChiTimerDb } from "./dexie-db";
import type { SolvePatch, StorageRepository } from "./repository";

export function defaultSessionIdForEvent(eventId: WcaEventId): string {
  return `default-${eventId}`;
}

export class DexieStorageRepository implements StorageRepository {
  async listSessions(): Promise<Session[]> {
    const db = getChiTimerDb();
    return db.sessions.orderBy("order").toArray();
  }

  async getOrCreateDefaultSession(eventId: WcaEventId): Promise<Session> {
    const db = getChiTimerDb();
    const id = defaultSessionIdForEvent(eventId);
    const existing = await db.sessions.get(id);
    if (existing) {
      return existing;
    }

    const now = Date.now();
    const count = await db.sessions.count();
    const event = getWcaEvent(eventId);
    const session: Session = {
      id,
      name: event.shortName,
      eventId,
      createdAt: now,
      updatedAt: now,
      order: count,
    };

    await db.sessions.put(session);
    return session;
  }

  async saveSession(session: Session): Promise<void> {
    const db = getChiTimerDb();
    await db.sessions.put({ ...session, updatedAt: Date.now() });
  }

  async deleteSession(sessionId: string): Promise<void> {
    const db = getChiTimerDb();
    await db.transaction("rw", db.sessions, db.solves, async () => {
      await db.solves.where("sessionId").equals(sessionId).delete();
      await db.sessions.delete(sessionId);
    });
  }

  async listAllSolves(): Promise<Solve[]> {
    const db = getChiTimerDb();
    return db.solves.orderBy("createdAt").toArray();
  }

  async listSolvesBySession(sessionId: string): Promise<Solve[]> {
    const db = getChiTimerDb();
    return db.solves
      .where("[sessionId+createdAt]")
      .between([sessionId, DexieMinKey], [sessionId, DexieMaxKey])
      .toArray();
  }

  async listSolvesByEvent(eventId: WcaEventId): Promise<Solve[]> {
    const db = getChiTimerDb();
    const list = await db.solves.where("eventId").equals(eventId).toArray();
    return list.sort((a, b) => a.createdAt - b.createdAt);
  }

  async countSolvesBySession(): Promise<Record<string, number>> {
    const db = getChiTimerDb();
    const counts: Record<string, number> = {};
    await db.solves.each((solve) => {
      counts[solve.sessionId] = (counts[solve.sessionId] ?? 0) + 1;
    });
    return counts;
  }

  async addSolve(solve: Solve): Promise<void> {
    const db = getChiTimerDb();
    await db.solves.put(solve);
  }

  async updateSolve(id: string, patch: SolvePatch): Promise<Solve | null> {
    const db = getChiTimerDb();
    const existing = await db.solves.get(id);
    if (!existing) return null;

    const updated: Solve = {
      ...existing,
      ...patch,
      updatedAt: Date.now(),
    };
    await db.solves.put(updated);
    return updated;
  }

  async deleteSolve(id: string): Promise<void> {
    const db = getChiTimerDb();
    await db.solves.delete(id);
  }

  async clearSessionSolves(sessionId: string): Promise<void> {
    const db = getChiTimerDb();
    await db.solves.where("sessionId").equals(sessionId).delete();
  }

  async importBundles(
    bundles: ImportedSessionBundle[],
    mode: "merge" | "replace"
  ): Promise<Session[]> {
    const db = getChiTimerDb();
    return db.transaction("rw", db.sessions, db.solves, async () => {
      if (mode === "replace") {
        await db.solves.clear();
        await db.sessions.clear();
      }

      const existingCount = mode === "replace" ? 0 : await db.sessions.count();
      const sessionsToPut: Session[] = [];
      const solvesToPut: Solve[] = [];

      bundles.forEach((bundle, idx) => {
        const session: Session = {
          ...bundle.session,
          order: existingCount + idx,
          updatedAt: Date.now(),
        };
        sessionsToPut.push(session);
        for (const solve of bundle.solves) {
          solvesToPut.push({
            ...solve,
            sessionId: session.id,
          });
        }
      });

      if (sessionsToPut.length > 0) {
        await db.sessions.bulkPut(sessionsToPut);
      }
      if (solvesToPut.length > 0) {
        await db.solves.bulkPut(solvesToPut);
      }

      return db.sessions.orderBy("order").toArray();
    });
  }

  async replaceAllFromSync(sessions: Session[], solves: Solve[]): Promise<void> {
    const db = getChiTimerDb();
    await db.transaction("rw", db.sessions, db.solves, async () => {
      await db.solves.clear();
      await db.sessions.clear();
      if (sessions.length > 0) {
        await db.sessions.bulkPut(sessions);
      }
      if (solves.length > 0) {
        await db.solves.bulkPut(solves);
      }
    });
  }
}

const DexieMinKey = -Infinity;
const DexieMaxKey = Infinity;

export const storageRepository: StorageRepository =
  new DexieStorageRepository();
