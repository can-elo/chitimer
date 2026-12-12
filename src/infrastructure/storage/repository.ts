import type { WcaEventId } from "@/domain/events/wca-events";
import type { Penalty, Session, Solve } from "@/domain/solves/types";
import type { ImportedSessionBundle } from "@/domain/transfer/import-export";

export interface SolvePatch {
  penalty?: Penalty;
  comment?: string;
  timeMs?: number;
}

export interface StorageRepository {
  listSessions(): Promise<Session[]>;
  getOrCreateDefaultSession(eventId: WcaEventId): Promise<Session>;
  saveSession(session: Session): Promise<void>;
  deleteSession(sessionId: string): Promise<void>;

  listAllSolves(): Promise<Solve[]>;
  listSolvesBySession(sessionId: string): Promise<Solve[]>;
  listSolvesByEvent(eventId: WcaEventId): Promise<Solve[]>;
  countSolvesBySession(): Promise<Record<string, number>>;
  addSolve(solve: Solve): Promise<void>;
  updateSolve(id: string, patch: SolvePatch): Promise<Solve | null>;
  deleteSolve(id: string): Promise<void>;
  clearSessionSolves(sessionId: string): Promise<void>;

  importBundles(
    bundles: ImportedSessionBundle[],
    mode: "merge" | "replace"
  ): Promise<Session[]>;

  replaceAllFromSync(sessions: Session[], solves: Solve[]): Promise<void>;
}
