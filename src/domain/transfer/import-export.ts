import {
  DEFAULT_EVENT_ID,
  isWcaEventId,
  type WcaEventId,
} from "@/domain/events/wca-events";
import { formatSolveTime, formatTimeMs } from "@/domain/solves/formatting";
import type {
  DisplayPrecision,
  Penalty,
  Session,
  Solve,
} from "@/domain/solves/types";

export interface ChiTimerExportPayload {
  app: "chitimer";
  version: 1;
  exportedAt: number;
  sessions: Session[];
  solves: Solve[];
}

export interface ImportedSessionBundle {
  session: Session;
  solves: Solve[];
}

export interface ParsedImportResult {
  format: "chitimer" | "cstimer";
  bundles: ImportedSessionBundle[];
  totalSolves: number;
}

const CSTIMER_SCRAMBLE_TYPE_TO_WCA: Record<string, WcaEventId> = {
  "333": "333",
  "333o": "333",
  "333ni": "333bf",
  "333bf": "333bf",
  "333oh": "333oh",
  "222so": "222",
  "222o": "222",
  "222": "222",
  "444wca": "444",
  "444m": "444",
  "444": "444",
  "444bld": "444bf",
  "444bf": "444bf",
  "555wca": "555",
  "555": "555",
  "555bld": "555bf",
  "555bf": "555bf",
  "666wca": "666",
  "666": "666",
  "777wca": "777",
  "777": "777",
  clkwca: "clock",
  clko: "clock",
  clk: "clock",
  clock: "clock",
  mgmp: "minx",
  mgmc: "minx",
  mgmo: "minx",
  minx: "minx",
  pyrso: "pyram",
  pyro: "pyram",
  pyrm: "pyram",
  pyram: "pyram",
  skbso: "skewb",
  skbo: "skewb",
  skewb: "skewb",
  sqrs: "sq1",
  sq1h: "sq1",
  sq1t: "sq1",
  sq1: "sq1",
};

const WCA_TO_CSTIMER_SCRAMBLE_TYPE: Record<WcaEventId, string> = {
  "333": "333",
  "222": "222so",
  "444": "444wca",
  "555": "555wca",
  "666": "666wca",
  "777": "777wca",
  "333oh": "333oh",
  "333bf": "333ni",
  clock: "clkwca",
  minx: "mgmp",
  pyram: "pyrso",
  skewb: "skbso",
  sq1: "sqrs",
  "444bf": "444bld",
  "555bf": "555bld",
};

export function mapCsTimerScrambleType(scrType?: string): WcaEventId {
  if (!scrType) return DEFAULT_EVENT_ID;
  const key = scrType.toLowerCase().trim();
  return CSTIMER_SCRAMBLE_TYPE_TO_WCA[key] ?? DEFAULT_EVENT_ID;
}

function makeId(prefix: string, idx: number, now: number): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${now}-${idx}-${Math.random().toString(36).slice(2, 8)}`;
}

export function serializeChiTimerExport(
  sessions: readonly Session[],
  solves: readonly Solve[]
): string {
  const payload: ChiTimerExportPayload = {
    app: "chitimer",
    version: 1,
    exportedAt: Date.now(),
    sessions: [...sessions],
    solves: [...solves],
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Exports ChiTimer sessions/solves into standard csTimer JSON format so users
 * have full two-way portability.
 */
export function serializeCsTimerExport(
  sessions: readonly Session[],
  solves: readonly Solve[]
): string {
  const solvesBySession = new Map<string, Solve[]>();
  for (const solve of solves) {
    const list = solvesBySession.get(solve.sessionId) ?? [];
    list.push(solve);
    solvesBySession.set(solve.sessionId, list);
  }

  const orderedSessions = [...sessions].sort((a, b) => a.order - b.order);
  const output: Record<string, unknown> = {};
  const sessionData: Record<string, unknown> = {};

  orderedSessions.forEach((session, idx) => {
    const num = idx + 1;
    const sessionKey = `session${num}`;
    const list = (solvesBySession.get(session.id) ?? []).sort(
      (a, b) => a.createdAt - b.createdAt
    );

    output[sessionKey] = list.map((solve) => {
      const penaltyCode =
        solve.penalty === "DNF" ? -1 : solve.penalty === "+2" ? 2000 : 0;
      const timestampSec = Math.floor(solve.createdAt / 1000);
      return [
        [penaltyCode, Math.max(0, Math.floor(solve.timeMs))],
        solve.scramble,
        solve.comment ?? "",
        timestampSec,
      ];
    });

    sessionData[String(num)] = {
      name: session.name,
      opt: { scrType: WCA_TO_CSTIMER_SCRAMBLE_TYPE[session.eventId] ?? "333" },
      rank: num,
    };
  });

  output.properties = {
    sessionData: JSON.stringify(sessionData),
  };

  return JSON.stringify(output, null, 2);
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function serializeSessionCsv(
  solves: readonly Solve[],
  precision: DisplayPrecision = 2
): string {
  const header = [
    "No.",
    "Time",
    "RawMs",
    "Penalty",
    "Scramble",
    "Comment",
    "Date",
  ].join(",");

  const rows = solves.map((solve, idx) =>
    [
      String(idx + 1),
      formatSolveTime(solve, precision),
      String(solve.timeMs),
      solve.penalty,
      escapeCsvCell(solve.scramble),
      escapeCsvCell(solve.comment ?? ""),
      new Date(solve.createdAt).toISOString(),
    ].join(",")
  );

  return [header, ...rows].join("\n");
}

function parsePenalty(value: unknown): Penalty {
  if (value === "+2" || value === "DNF" || value === "OK") return value;
  return "OK";
}

function parseChiTimerPayload(raw: Record<string, unknown>): ParsedImportResult {
  const now = Date.now();
  const rawSessions = Array.isArray(raw.sessions) ? raw.sessions : [];
  const rawSolves = Array.isArray(raw.solves) ? raw.solves : [];

  const sessionMap = new Map<string, ImportedSessionBundle>();

  rawSessions.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const obj = item as Record<string, unknown>;
    const id =
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id
        : makeId("session", idx, now);
    const eventId: WcaEventId =
      typeof obj.eventId === "string" && isWcaEventId(obj.eventId)
        ? obj.eventId
        : DEFAULT_EVENT_ID;
    const name =
      typeof obj.name === "string" && obj.name.trim()
        ? obj.name.trim()
        : `Session ${idx + 1}`;
    const createdAt = typeof obj.createdAt === "number" ? obj.createdAt : now;
    const updatedAt =
      typeof obj.updatedAt === "number" ? obj.updatedAt : createdAt;
    const order = typeof obj.order === "number" ? obj.order : idx;

    sessionMap.set(id, {
      session: { id, name, eventId, createdAt, updatedAt, order },
      solves: [],
    });
  });

  let totalSolves = 0;
  rawSolves.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const obj = item as Record<string, unknown>;
    const sessionId = typeof obj.sessionId === "string" ? obj.sessionId : "";
    const bundle = sessionMap.get(sessionId);
    if (!bundle) return;

    const timeMs =
      typeof obj.timeMs === "number" && Number.isFinite(obj.timeMs)
        ? Math.max(0, Math.floor(obj.timeMs))
        : 0;
    const penalty = parsePenalty(obj.penalty);
    const scramble = typeof obj.scramble === "string" ? obj.scramble : "";
    const comment =
      typeof obj.comment === "string" && obj.comment.trim()
        ? obj.comment.trim()
        : undefined;
    const createdAt =
      typeof obj.createdAt === "number" ? obj.createdAt : now + idx;
    const updatedAt =
      typeof obj.updatedAt === "number" ? obj.updatedAt : createdAt;
    const eventId: WcaEventId =
      typeof obj.eventId === "string" && isWcaEventId(obj.eventId)
        ? obj.eventId
        : bundle.session.eventId;

    bundle.solves.push({
      id:
        typeof obj.id === "string" && obj.id.trim()
          ? obj.id
          : makeId("solve", idx, now),
      sessionId: bundle.session.id,
      eventId,
      timeMs,
      penalty,
      scramble,
      comment,
      inputMethod:
        obj.inputMethod === "keyboard" ||
        obj.inputMethod === "touch" ||
        obj.inputMethod === "manual" ||
        obj.inputMethod === "stackmat" ||
        obj.inputMethod === "bluetooth"
          ? obj.inputMethod
          : "manual",
      createdAt,
      updatedAt,
    });
    totalSolves += 1;
  });

  const bundles = [...sessionMap.values()].sort(
    (a, b) => a.session.order - b.session.order
  );
  for (const b of bundles) {
    b.solves.sort((a, b) => a.createdAt - b.createdAt);
  }

  return { format: "chitimer", bundles, totalSolves };
}

interface CsTimerSessionMeta {
  name?: string;
  opt?: { scrType?: string };
  rank?: number;
}

function parseCsTimerPayload(raw: Record<string, unknown>): ParsedImportResult {
  const now = Date.now();
  const sessionMetaMap = new Map<number, CsTimerSessionMeta>();

  const props = raw.properties as Record<string, unknown> | undefined;
  if (props && props.sessionData !== undefined) {
    try {
      const parsedMeta =
        typeof props.sessionData === "string"
          ? (JSON.parse(props.sessionData) as Record<string, CsTimerSessionMeta>)
          : (props.sessionData as Record<string, CsTimerSessionMeta>);
      if (parsedMeta && typeof parsedMeta === "object") {
        for (const [k, meta] of Object.entries(parsedMeta)) {
          const num = Number.parseInt(k, 10);
          if (!Number.isNaN(num) && meta && typeof meta === "object") {
            sessionMetaMap.set(num, meta);
          }
        }
      }
    } catch {
      // Ignore malformed sessionData metadata and fall back to defaults
    }
  }

  const sessionEntries: Array<{ num: number; solvesRaw: unknown[] }> = [];
  for (const [key, value] of Object.entries(raw)) {
    const match = /^session(\d+)$/.exec(key);
    if (!match || !Array.isArray(value)) continue;
    const num = Number.parseInt(match[1]!, 10);
    sessionEntries.push({ num, solvesRaw: value });
  }

  sessionEntries.sort((a, b) => {
    const rankA = sessionMetaMap.get(a.num)?.rank ?? a.num;
    const rankB = sessionMetaMap.get(b.num)?.rank ?? b.num;
    return rankA - rankB;
  });

  const bundles: ImportedSessionBundle[] = [];
  let totalSolves = 0;

  sessionEntries.forEach(({ num, solvesRaw }, orderIdx) => {
    const meta = sessionMetaMap.get(num);
    const eventId = mapCsTimerScrambleType(meta?.opt?.scrType);
    const name =
      typeof meta?.name === "string" && meta.name.trim()
        ? meta.name.trim()
        : `csTimer ${num}`;

    // Skip completely empty unnamed sessions only if they have 0 solves and no explicit custom name
    if (solvesRaw.length === 0 && !meta?.name) {
      return;
    }

    const sessionId = makeId(`cstimer-s${num}`, orderIdx, now);
    const solves: Solve[] = [];

    solvesRaw.forEach((tuple, idx) => {
      if (!Array.isArray(tuple) || tuple.length < 1) return;
      const timeArr = tuple[0];
      if (!Array.isArray(timeArr) || timeArr.length < 2) return;

      const penaltyCode = Number(timeArr[0]);
      const rawMs = Number(timeArr[1]);
      if (!Number.isFinite(rawMs)) return;

      const penalty: Penalty =
        penaltyCode === -1 ? "DNF" : penaltyCode === 2000 ? "+2" : "OK";
      const scramble = typeof tuple[1] === "string" ? tuple[1].trim() : "";
      const commentRaw = typeof tuple[2] === "string" ? tuple[2].trim() : "";
      const rawTs = typeof tuple[3] === "number" ? tuple[3] : null;
      // csTimer stores timestamps in seconds; normalize to ms
      const createdAt =
        rawTs && rawTs > 0
          ? rawTs < 1e12
            ? rawTs * 1000
            : rawTs
          : now + idx;

      solves.push({
        id: makeId(`cstimer-${num}`, idx, now),
        sessionId,
        eventId,
        timeMs: Math.max(0, Math.floor(rawMs)),
        penalty,
        scramble,
        comment: commentRaw || undefined,
        inputMethod: "keyboard",
        createdAt,
        updatedAt: createdAt,
      });
    });

    solves.sort((a, b) => a.createdAt - b.createdAt);
    totalSolves += solves.length;

    bundles.push({
      session: {
        id: sessionId,
        name,
        eventId,
        createdAt: solves[0]?.createdAt ?? now,
        updatedAt: now,
        order: orderIdx,
      },
      solves,
    });
  });

  return { format: "cstimer", bundles, totalSolves };
}

export function parseImportJson(jsonText: string): ParsedImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Invalid JSON file");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Unsupported import format");
  }

  const record = parsed as Record<string, unknown>;

  if (record.app === "chitimer" && Array.isArray(record.sessions)) {
    return parseChiTimerPayload(record);
  }

  const hasCsTimerSessions = Object.keys(record).some((k) =>
    /^session\d+$/.test(k)
  );
  if (hasCsTimerSessions) {
    return parseCsTimerPayload(record);
  }

  throw new Error("Unrecognized JSON structure (expected ChiTimer or csTimer export)");
}

export function formatSessionSummaryText(
  sessionName: string,
  solves: readonly Solve[],
  stats: {
    count: number;
    sessionMean: { kind: "time"; ms: number } | { kind: "dnf" } | null;
    bestSingle: { kind: "time"; ms: number } | { kind: "dnf" } | null;
    bestAo5: { kind: "time"; ms: number } | { kind: "dnf" } | null;
    bestAo12: { kind: "time"; ms: number } | { kind: "dnf" } | null;
    bestAo100: { kind: "time"; ms: number } | { kind: "dnf" } | null;
  },
  precision: DisplayPrecision = 2
): string {
  const fmt = (
    val: { kind: "time"; ms: number } | { kind: "dnf" } | null
  ): string => {
    if (!val) return "—";
    return val.kind === "dnf" ? "DNF" : formatTimeMs(val.ms, precision);
  };

  const lines = [
    `ChiTimer — ${sessionName} (${stats.count} solves)`,
    `Mean: ${fmt(stats.sessionMean)} | Best single: ${fmt(stats.bestSingle)}`,
    `Best ao5: ${fmt(stats.bestAo5)} | Best ao12: ${fmt(stats.bestAo12)} | Best ao100: ${fmt(stats.bestAo100)}`,
    "",
    solves.map((s, i) => `${i + 1}. ${formatSolveTime(s, precision)}`).join(", "),
  ];
  return lines.join("\n");
}
