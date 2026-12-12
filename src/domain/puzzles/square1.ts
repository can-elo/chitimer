export type Sq1FaceColor = "U" | "D" | "F" | "R" | "B" | "L";

export interface Sq1Slot {
  pieceId: string;
  isCorner: boolean;
  faceColor: Sq1FaceColor;
  sideColor: Sq1FaceColor;
}

export interface Sq1State {
  /** 12 slots on U layer, clockwise viewed from above, starting at 285 deg (-75 deg). */
  u: Sq1Slot[];
  /** 12 slots on D layer, clockwise viewed from above, starting at 285 deg (-75 deg). */
  d: Sq1Slot[];
  /** True when equator right half is rotated 180 deg from solved orientation. */
  equatorFlipped: boolean;
}

export type Sq1LayerPiece =
  | {
      pieceId: string;
      isCorner: true;
      /** Starting slot index in 0..11 (angle = -75 + startSlot * 30 deg). */
      startSlot: number;
      faceColor: Sq1FaceColor;
      /** [leadingSide, trailingSide] in clockwise top-down order. */
      sideColors: [Sq1FaceColor, Sq1FaceColor];
    }
  | {
      pieceId: string;
      isCorner: false;
      /** Starting slot index in 0..11 (angle = -75 + startSlot * 30 deg). */
      startSlot: number;
      faceColor: Sq1FaceColor;
      sideColors: [Sq1FaceColor];
    };

export const SQ1_COLOR_HEX: Record<Sq1FaceColor, string> = {
  U: "#f8fafc", // White
  D: "#facc15", // Yellow
  F: "#22c55e", // Green
  R: "#ef4444", // Red
  B: "#3b82f6", // Blue
  L: "#f97316", // Orange
};

export function createSolvedSquare1(): Sq1State {
  const u: Sq1Slot[] = [
    // Right half (0..5): UBR, UR, URF, UF
    { pieceId: "UBR", isCorner: true, faceColor: "U", sideColor: "B" },
    { pieceId: "UBR", isCorner: true, faceColor: "U", sideColor: "R" },
    { pieceId: "UR", isCorner: false, faceColor: "U", sideColor: "R" },
    { pieceId: "URF", isCorner: true, faceColor: "U", sideColor: "R" },
    { pieceId: "URF", isCorner: true, faceColor: "U", sideColor: "F" },
    { pieceId: "UF", isCorner: false, faceColor: "U", sideColor: "F" },
    // Left half (6..11): UFL, UL, ULB, UB
    { pieceId: "UFL", isCorner: true, faceColor: "U", sideColor: "F" },
    { pieceId: "UFL", isCorner: true, faceColor: "U", sideColor: "L" },
    { pieceId: "UL", isCorner: false, faceColor: "U", sideColor: "L" },
    { pieceId: "ULB", isCorner: true, faceColor: "U", sideColor: "L" },
    { pieceId: "ULB", isCorner: true, faceColor: "U", sideColor: "B" },
    { pieceId: "UB", isCorner: false, faceColor: "U", sideColor: "B" },
  ];

  const d: Sq1Slot[] = [
    // Right half (0..5): DBR, DR, DFR, DF
    { pieceId: "DBR", isCorner: true, faceColor: "D", sideColor: "B" },
    { pieceId: "DBR", isCorner: true, faceColor: "D", sideColor: "R" },
    { pieceId: "DR", isCorner: false, faceColor: "D", sideColor: "R" },
    { pieceId: "DFR", isCorner: true, faceColor: "D", sideColor: "R" },
    { pieceId: "DFR", isCorner: true, faceColor: "D", sideColor: "F" },
    { pieceId: "DF", isCorner: false, faceColor: "D", sideColor: "F" },
    // Left half (6..11): DFL, DL, DLB, DB
    { pieceId: "DFL", isCorner: true, faceColor: "D", sideColor: "F" },
    { pieceId: "DFL", isCorner: true, faceColor: "D", sideColor: "L" },
    { pieceId: "DL", isCorner: false, faceColor: "D", sideColor: "L" },
    { pieceId: "DLB", isCorner: true, faceColor: "D", sideColor: "L" },
    { pieceId: "DLB", isCorner: true, faceColor: "D", sideColor: "B" },
    { pieceId: "DB", isCorner: false, faceColor: "D", sideColor: "B" },
  ];

  return { u, d, equatorFlipped: false };
}

function rotateArray<T>(arr: readonly T[], shiftCw: number): T[] {
  const n = arr.length;
  const k = ((shiftCw % n) + n) % n;
  const out = new Array<T>(n);
  for (let i = 0; i < n; i += 1) {
    out[i] = arr[(i - k + n) % n]!;
  }
  return out;
}

export function canSliceSquare1(state: Sq1State): boolean {
  const layerCutBlocked = (layer: readonly Sq1Slot[]) =>
    layer[0]!.pieceId === layer[11]!.pieceId ||
    layer[5]!.pieceId === layer[6]!.pieceId;
  return !layerCutBlocked(state.u) && !layerCutBlocked(state.d);
}

export function turnSquare1(
  state: Sq1State,
  uSteps: number,
  dSteps: number
): Sq1State {
  // uSteps > 0: clockwise viewed from above (+uSteps in top-down CW slots)
  // dSteps > 0: clockwise viewed from below (-dSteps in top-down CW slots)
  return {
    u: rotateArray(state.u, uSteps),
    d: rotateArray(state.d, -dSteps),
    equatorFlipped: state.equatorFlipped,
  };
}

export function sliceSquare1(state: Sq1State): Sq1State {
  if (!canSliceSquare1(state)) {
    return state;
  }

  const nextU = [...state.u];
  const nextD = [...state.d];

  for (let i = 0; i < 6; i += 1) {
    nextU[i] = state.d[5 - i]!;
    nextD[i] = state.u[5 - i]!;
  }

  return {
    u: nextU,
    d: nextD,
    equatorFlipped: !state.equatorFlipped,
  };
}

export function applySquare1Scramble(scramble: string): Sq1State {
  let state = createSolvedSquare1();
  if (!scramble.trim()) return state;

  const tokenRegex = /\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)|\//g;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(scramble)) !== null) {
    if (match[0] === "/") {
      state = sliceSquare1(state);
    } else {
      const u = Number.parseInt(match[1] ?? "0", 10);
      const d = Number.parseInt(match[2] ?? "0", 10);
      if (!Number.isNaN(u) && !Number.isNaN(d)) {
        state = turnSquare1(state, u, d);
      }
    }
  }

  return state;
}

/**
 * Extracts physical pieces (edges of span 1, corners of span 2) from a 12-slot layer,
 * properly handling corners that straddle the slot 11 -> slot 0 boundary.
 */
export function extractLayerPieces(
  slots: readonly Sq1Slot[]
): Sq1LayerPiece[] {
  const pieces: Sq1LayerPiece[] = [];
  const wrapsCorner =
    slots[11]!.isCorner && slots[11]!.pieceId === slots[0]!.pieceId;

  let i = wrapsCorner ? 1 : 0;
  const end = wrapsCorner ? 11 : 12;

  while (i < end) {
    const slot = slots[i]!;
    if (slot.isCorner) {
      const next = slots[(i + 1) % 12]!;
      pieces.push({
        pieceId: slot.pieceId,
        isCorner: true,
        startSlot: i,
        faceColor: slot.faceColor,
        sideColors: [slot.sideColor, next.sideColor],
      });
      i += 2;
    } else {
      pieces.push({
        pieceId: slot.pieceId,
        isCorner: false,
        startSlot: i,
        faceColor: slot.faceColor,
        sideColors: [slot.sideColor],
      });
      i += 1;
    }
  }

  if (wrapsCorner) {
    const lead = slots[11]!;
    const trail = slots[0]!;
    pieces.push({
      pieceId: lead.pieceId,
      isCorner: true,
      startSlot: 11,
      faceColor: lead.faceColor,
      sideColors: [lead.sideColor, trail.sideColor],
    });
  }

  return pieces;
}

export function isLayerCubeShape(slots: readonly Sq1Slot[]): boolean {
  const pieces = extractLayerPieces(slots);
  if (pieces.length !== 8) return false;
  for (let i = 0; i < pieces.length; i += 1) {
    const curr = pieces[i]!;
    const next = pieces[(i + 1) % pieces.length]!;
    if (curr.isCorner === next.isCorner) return false;
  }
  return true;
}
