export type WcaTimedEventId =
  | "333"
  | "222"
  | "444"
  | "555"
  | "666"
  | "777"
  | "333bf"
  | "333oh"
  | "clock"
  | "minx"
  | "pyram"
  | "skewb"
  | "sq1"
  | "444bf"
  | "555bf";

// Extensible union ready for future FMC / Multi-Blind modes
export type WcaEventId = WcaTimedEventId;

export type EventScoringKind = "time" | "moves" | "multiblind";

export type TwistyPuzzleId =
  | "3x3x3"
  | "2x2x2"
  | "4x4x4"
  | "5x5x5"
  | "6x6x6"
  | "7x7x7"
  | "clock"
  | "megaminx"
  | "pyraminx"
  | "skewb"
  | "square1";

export interface WcaEventDefinition {
  id: WcaEventId;
  shortName: string;
  name: string;
  cubingEventId: string;
  twistyPuzzle: TwistyPuzzleId;
  scoringKind: EventScoringKind;
  supportsInspection: boolean;
  /** Default scramble text size class hint for long scrambles (6x6, 7x7, Megaminx) */
  scrambleDensity: "compact" | "normal" | "dense";
}

export const WCA_EVENTS: readonly WcaEventDefinition[] = [
  {
    id: "333",
    shortName: "3×3",
    name: "3×3×3 Cube",
    cubingEventId: "333",
    twistyPuzzle: "3x3x3",
    scoringKind: "time",
    supportsInspection: true,
    scrambleDensity: "normal",
  },
  {
    id: "222",
    shortName: "2×2",
    name: "2×2×2 Cube",
    cubingEventId: "222",
    twistyPuzzle: "2x2x2",
    scoringKind: "time",
    supportsInspection: true,
    scrambleDensity: "compact",
  },
  {
    id: "444",
    shortName: "4×4",
    name: "4×4×4 Cube",
    cubingEventId: "444",
    twistyPuzzle: "4x4x4",
    scoringKind: "time",
    supportsInspection: true,
    scrambleDensity: "normal",
  },
  {
    id: "555",
    shortName: "5×5",
    name: "5×5×5 Cube",
    cubingEventId: "555",
    twistyPuzzle: "5x5x5",
    scoringKind: "time",
    supportsInspection: true,
    scrambleDensity: "dense",
  },
  {
    id: "666",
    shortName: "6×6",
    name: "6×6×6 Cube",
    cubingEventId: "666",
    twistyPuzzle: "6x6x6",
    scoringKind: "time",
    supportsInspection: true,
    scrambleDensity: "dense",
  },
  {
    id: "777",
    shortName: "7×7",
    name: "7×7×7 Cube",
    cubingEventId: "777",
    twistyPuzzle: "7x7x7",
    scoringKind: "time",
    supportsInspection: true,
    scrambleDensity: "dense",
  },
  {
    id: "333oh",
    shortName: "3×3 OH",
    name: "3×3×3 One-Handed",
    cubingEventId: "333oh",
    twistyPuzzle: "3x3x3",
    scoringKind: "time",
    supportsInspection: true,
    scrambleDensity: "normal",
  },
  {
    id: "333bf",
    shortName: "3BLD",
    name: "3×3×3 Blindfolded",
    cubingEventId: "333bf",
    twistyPuzzle: "3x3x3",
    scoringKind: "time",
    supportsInspection: false,
    scrambleDensity: "normal",
  },
  {
    id: "clock",
    shortName: "Clock",
    name: "Clock",
    cubingEventId: "clock",
    twistyPuzzle: "clock",
    scoringKind: "time",
    supportsInspection: true,
    scrambleDensity: "normal",
  },
  {
    id: "minx",
    shortName: "Megaminx",
    name: "Megaminx",
    cubingEventId: "minx",
    twistyPuzzle: "megaminx",
    scoringKind: "time",
    supportsInspection: true,
    scrambleDensity: "dense",
  },
  {
    id: "pyram",
    shortName: "Pyraminx",
    name: "Pyraminx",
    cubingEventId: "pyram",
    twistyPuzzle: "pyraminx",
    scoringKind: "time",
    supportsInspection: true,
    scrambleDensity: "compact",
  },
  {
    id: "skewb",
    shortName: "Skewb",
    name: "Skewb",
    cubingEventId: "skewb",
    twistyPuzzle: "skewb",
    scoringKind: "time",
    supportsInspection: true,
    scrambleDensity: "compact",
  },
  {
    id: "sq1",
    shortName: "SQ-1",
    name: "Square-1",
    cubingEventId: "sq1",
    twistyPuzzle: "square1",
    scoringKind: "time",
    supportsInspection: true,
    scrambleDensity: "normal",
  },
  {
    id: "444bf",
    shortName: "4BLD",
    name: "4×4×4 Blindfolded",
    cubingEventId: "444bf",
    twistyPuzzle: "4x4x4",
    scoringKind: "time",
    supportsInspection: false,
    scrambleDensity: "normal",
  },
  {
    id: "555bf",
    shortName: "5BLD",
    name: "5×5×5 Blindfolded",
    cubingEventId: "555bf",
    twistyPuzzle: "5x5x5",
    scoringKind: "time",
    supportsInspection: false,
    scrambleDensity: "dense",
  },
] as const;

export const DEFAULT_EVENT_ID: WcaEventId = "333";

const EVENT_MAP = new Map<WcaEventId, WcaEventDefinition>(
  WCA_EVENTS.map((event) => [event.id, event])
);

export function getWcaEvent(id: WcaEventId): WcaEventDefinition {
  return EVENT_MAP.get(id) ?? WCA_EVENTS[0]!;
}

export function isWcaEventId(value: string): value is WcaEventId {
  return EVENT_MAP.has(value as WcaEventId);
}
