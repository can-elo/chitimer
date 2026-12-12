import { describe, expect, it } from "vitest";
import {
  mergeSyncState,
  scopeGuestDefaultIdsForUser,
} from "@/domain/sync/merge";
import type { Session, Solve } from "@/domain/solves/types";

const makeSession = (id: string, name: string, updatedAt: number, order = 0): Session => ({
  id,
  name,
  eventId: "333",
  createdAt: 1000,
  updatedAt,
  order,
});

const makeSolve = (
  id: string,
  sessionId: string,
  timeMs: number,
  updatedAt: number,
  penalty: Solve["penalty"] = "OK"
): Solve => ({
  id,
  sessionId,
  eventId: "333",
  timeMs,
  penalty,
  scramble: "R U R' U'",
  inputMethod: "keyboard",
  createdAt: updatedAt,
  updatedAt,
});

describe("cloud sync LWW merge engine", () => {
  it("scopes guest default session IDs per user without mutating custom UUID sessions", () => {
    const sessions = [
      makeSession("default-333", "3×3", 1000, 0),
      makeSession("custom-uuid-1", "Comp Sim", 2000, 1),
    ];
    const solves = [
      makeSolve("s1", "default-333", 10500, 1000),
      makeSolve("s2", "custom-uuid-1", 9800, 2000),
    ];

    const scoped = scopeGuestDefaultIdsForUser(sessions, solves, "user-42");
    expect(scoped.sessions[0]?.id).toBe("user-42:default-333");
    expect(scoped.sessions[1]?.id).toBe("custom-uuid-1");
    expect(scoped.solves[0]?.sessionId).toBe("user-42:default-333");
    expect(scoped.solves[1]?.sessionId).toBe("custom-uuid-1");
  });

  it("merges local guest solves with remote cloud solves using Last-Write-Wins", () => {
    const local = {
      sessions: [makeSession("sess-1", "Renamed Locally", 5000, 0)],
      solves: [
        makeSolve("s1", "sess-1", 10000, 2000, "+2"), // newer penalty edit locally
        makeSolve("s-local", "sess-1", 9400, 4000, "OK"),
      ],
      tombstones: { sessions: {}, solves: {} },
    };

    const remote = {
      sessions: [
        makeSession("sess-1", "Old Cloud Name", 3000, 0),
        makeSession("sess-2", "Cloud 2x2", 3500, 1),
      ],
      solves: [
        makeSolve("s1", "sess-1", 10000, 1500, "OK"),
        makeSolve("s-remote", "sess-2", 3200, 3600, "OK"),
      ],
      tombstones: { sessions: {}, solves: {} },
    };

    const merged = mergeSyncState(local, remote);
    expect(merged.sessions).toHaveLength(2);
    expect(merged.sessions.find((s) => s.id === "sess-1")?.name).toBe(
      "Renamed Locally"
    );
    expect(merged.solves).toHaveLength(3);
    expect(merged.solves.find((s) => s.id === "s1")?.penalty).toBe("+2");
  });

  it("honors deletion tombstones and drops solves of deleted sessions", () => {
    const local = {
      sessions: [],
      solves: [],
      tombstones: {
        sessions: { "sess-del": 9000 },
        solves: { "solve-del": 8000 },
      },
    };

    const remote = {
      sessions: [
        makeSession("sess-keep", "Keep", 2000, 0),
        makeSession("sess-del", "Deleted", 3000, 1),
      ],
      solves: [
        makeSolve("solve-keep", "sess-keep", 11000, 2000),
        makeSolve("solve-del", "sess-keep", 12000, 2500),
        makeSolve("solve-orphan", "sess-del", 13000, 3000),
      ],
      tombstones: { sessions: {}, solves: {} },
    };

    const merged = mergeSyncState(local, remote);
    expect(merged.sessions.map((s) => s.id)).toEqual(["sess-keep"]);
    expect(merged.solves.map((s) => s.id)).toEqual(["solve-keep"]);
  });
});
