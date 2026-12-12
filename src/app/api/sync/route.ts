import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { auth } from "@/auth";
import { getDb } from "@/db";
import { cubeSessions, solves as solvesTable } from "@/db/schema";
import {
  DEFAULT_EVENT_ID,
  isWcaEventId,
  type WcaEventId,
} from "@/domain/events/wca-events";
import type { InputMethod, Penalty, Session, Solve } from "@/domain/solves/types";
import {
  mergeSyncState,
  scopeGuestDefaultIdsForUser,
  type SyncPayload,
  type SyncTombstones,
} from "@/domain/sync/merge";

export const dynamic = "force-dynamic";

function sanitizePenalty(value: unknown): Penalty {
  return value === "+2" || value === "DNF" ? value : "OK";
}

function sanitizeInputMethod(value: unknown): InputMethod {
  if (
    value === "keyboard" ||
    value === "touch" ||
    value === "manual" ||
    value === "stackmat" ||
    value === "bluetooth"
  ) {
    return value;
  }
  return "keyboard";
}

function sanitizeEventId(value: unknown): WcaEventId {
  return typeof value === "string" && isWcaEventId(value)
    ? value
    : DEFAULT_EVENT_ID;
}

function parseSyncRequestBody(raw: unknown): SyncPayload | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const body = raw as Record<string, unknown>;

  const rawSessions = Array.isArray(body.sessions) ? body.sessions : [];
  const rawSolves = Array.isArray(body.solves) ? body.solves : [];
  const rawTombstones =
    body.tombstones && typeof body.tombstones === "object"
      ? (body.tombstones as Record<string, unknown>)
      : {};

  const sessions: Session[] = [];
  for (const item of rawSessions) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== "string" || !obj.id.trim()) continue;
    sessions.push({
      id: obj.id.trim().slice(0, 128),
      name:
        typeof obj.name === "string" && obj.name.trim()
          ? obj.name.trim().slice(0, 120)
          : "Session",
      eventId: sanitizeEventId(obj.eventId),
      createdAt:
        typeof obj.createdAt === "number" && Number.isFinite(obj.createdAt)
          ? Math.floor(obj.createdAt)
          : Date.now(),
      updatedAt:
        typeof obj.updatedAt === "number" && Number.isFinite(obj.updatedAt)
          ? Math.floor(obj.updatedAt)
          : Date.now(),
      order:
        typeof obj.order === "number" && Number.isFinite(obj.order)
          ? Math.floor(obj.order)
          : 0,
    });
  }

  const solves: Solve[] = [];
  for (const item of rawSolves) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.id !== "string" ||
      !obj.id.trim() ||
      typeof obj.sessionId !== "string" ||
      !obj.sessionId.trim()
    ) {
      continue;
    }
    solves.push({
      id: obj.id.trim().slice(0, 128),
      sessionId: obj.sessionId.trim().slice(0, 128),
      eventId: sanitizeEventId(obj.eventId),
      timeMs:
        typeof obj.timeMs === "number" && Number.isFinite(obj.timeMs)
          ? Math.max(0, Math.floor(obj.timeMs))
          : 0,
      penalty: sanitizePenalty(obj.penalty),
      scramble:
        typeof obj.scramble === "string" ? obj.scramble.slice(0, 1000) : "",
      comment:
        typeof obj.comment === "string" && obj.comment.trim()
          ? obj.comment.trim().slice(0, 500)
          : undefined,
      inputMethod: sanitizeInputMethod(obj.inputMethod),
      createdAt:
        typeof obj.createdAt === "number" && Number.isFinite(obj.createdAt)
          ? Math.floor(obj.createdAt)
          : Date.now(),
      updatedAt:
        typeof obj.updatedAt === "number" && Number.isFinite(obj.updatedAt)
          ? Math.floor(obj.updatedAt)
          : Date.now(),
    });
  }

  const parseTombstoneMap = (input: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (!input || typeof input !== "object" || Array.isArray(input)) return out;
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isFinite(v) && v > 0) {
        out[k.slice(0, 128)] = Math.floor(v);
      }
    }
    return out;
  };

  const tombstones: SyncTombstones = {
    sessions: parseTombstoneMap(rawTombstones.sessions),
    solves: parseTombstoneMap(rawTombstones.solves),
  };

  return { sessions, solves, tombstones };
}

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json(
      { error: "Database is not configured" },
      { status: 503 }
    );
  }

  let jsonBody: unknown;
  try {
    jsonBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const clientPayload = parseSyncRequestBody(jsonBody);
  if (!clientPayload) {
    return NextResponse.json({ error: "Invalid sync payload" }, { status: 400 });
  }

  // Scope generic guest default session IDs ("default-333") to this authenticated user
  const scopedClient = scopeGuestDefaultIdsForUser(
    clientPayload.sessions,
    clientPayload.solves,
    userId
  );

  const localPayload: SyncPayload = {
    sessions: scopedClient.sessions,
    solves: scopedClient.solves,
    tombstones: clientPayload.tombstones,
  };

  const merged = await db.transaction(async (tx) => {
    const remoteSessionRows = await tx
      .select()
      .from(cubeSessions)
      .where(eq(cubeSessions.userId, userId));

    const remoteSolveRows = await tx
      .select()
      .from(solvesTable)
      .where(eq(solvesTable.userId, userId));

    const remoteSessions: Session[] = [];
    const remoteSessionTombstones: Record<string, number> = {};
    for (const row of remoteSessionRows) {
      if (row.deletedAt !== null) {
        remoteSessionTombstones[row.id] = row.deletedAt;
      } else {
        remoteSessions.push({
          id: row.id,
          name: row.name,
          eventId: sanitizeEventId(row.eventId),
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          order: row.order,
        });
      }
    }

    const remoteSolves: Solve[] = [];
    const remoteSolveTombstones: Record<string, number> = {};
    for (const row of remoteSolveRows) {
      if (row.deletedAt !== null) {
        remoteSolveTombstones[row.id] = row.deletedAt;
      } else {
        remoteSolves.push({
          id: row.id,
          sessionId: row.sessionId,
          eventId: sanitizeEventId(row.eventId),
          timeMs: row.timeMs,
          penalty: sanitizePenalty(row.penalty),
          scramble: row.scramble,
          comment: row.comment ?? undefined,
          inputMethod: sanitizeInputMethod(row.inputMethod),
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          extra: row.extra ?? undefined,
        });
      }
    }

    const result = mergeSyncState(localPayload, {
      sessions: remoteSessions,
      solves: remoteSolves,
      tombstones: {
        sessions: remoteSessionTombstones,
        solves: remoteSolveTombstones,
      },
    });

    // Upsert surviving sessions owned by this user
    for (const s of result.sessions) {
      await tx
        .insert(cubeSessions)
        .values({
          id: s.id,
          userId,
          name: s.name,
          eventId: s.eventId,
          order: s.order,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
          deletedAt: null,
        })
        .onConflictDoUpdate({
          target: cubeSessions.id,
          set: {
            name: s.name,
            eventId: s.eventId,
            order: s.order,
            updatedAt: s.updatedAt,
            deletedAt: null,
          },
          where: eq(cubeSessions.userId, userId),
        });
    }

    // Upsert surviving solves owned by this user
    for (const solve of result.solves) {
      await tx
        .insert(solvesTable)
        .values({
          id: solve.id,
          userId,
          sessionId: solve.sessionId,
          eventId: solve.eventId,
          timeMs: solve.timeMs,
          penalty: solve.penalty,
          scramble: solve.scramble,
          comment: solve.comment ?? null,
          inputMethod: solve.inputMethod,
          createdAt: solve.createdAt,
          updatedAt: solve.updatedAt,
          deletedAt: null,
          extra: solve.extra ?? null,
        })
        .onConflictDoUpdate({
          target: solvesTable.id,
          set: {
            sessionId: solve.sessionId,
            eventId: solve.eventId,
            timeMs: solve.timeMs,
            penalty: solve.penalty,
            scramble: solve.scramble,
            comment: solve.comment ?? null,
            updatedAt: solve.updatedAt,
            deletedAt: null,
          },
          where: eq(solvesTable.userId, userId),
        });
    }

    // Soft-delete any remote sessions tombstoned by client
    const survivingSessionIds = new Set(result.sessions.map((s) => s.id));
    const sessionIdsToDelete = Object.keys(localPayload.tombstones.sessions).filter(
      (id) => !survivingSessionIds.has(id)
    );
    if (sessionIdsToDelete.length > 0) {
      await tx
        .update(cubeSessions)
        .set({ deletedAt: Date.now() })
        .where(
          and(
            eq(cubeSessions.userId, userId),
            inArray(cubeSessions.id, sessionIdsToDelete)
          )
        );
    }

    // Soft-delete any remote solves tombstoned by client
    const survivingSolveIds = new Set(result.solves.map((s) => s.id));
    const solveIdsToDelete = Object.keys(localPayload.tombstones.solves).filter(
      (id) => !survivingSolveIds.has(id)
    );
    if (solveIdsToDelete.length > 0) {
      await tx
        .update(solvesTable)
        .set({ deletedAt: Date.now() })
        .where(
          and(
            eq(solvesTable.userId, userId),
            inArray(solvesTable.id, solveIdsToDelete)
          )
        );
    }

    return result;
  });

  return NextResponse.json({
    syncedAt: Date.now(),
    sessions: merged.sessions,
    solves: merged.solves,
  });
}
