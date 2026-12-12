import { describe, expect, it } from "vitest";
import {
  applySquare1Scramble,
  canSliceSquare1,
  createSolvedSquare1,
  extractLayerPieces,
  isLayerCubeShape,
} from "@/domain/puzzles/square1";

describe("Square-1 WCA state simulator", () => {
  it("starts in solved cubeshape with 8 alternating pieces per layer", () => {
    const state = createSolvedSquare1();
    expect(isLayerCubeShape(state.u)).toBe(true);
    expect(isLayerCubeShape(state.d)).toBe(true);
    expect(canSliceSquare1(state)).toBe(true);
    expect(extractLayerPieces(state.u)).toHaveLength(8);
    expect(extractLayerPieces(state.d)).toHaveLength(8);
  });

  it("turns solved into kite-kite on single / and returns to solved on / /", () => {
    const kite = applySquare1Scramble("/");
    expect(kite.equatorFlipped).toBe(true);
    expect(isLayerCubeShape(kite.u)).toBe(false);
    expect(isLayerCubeShape(kite.d)).toBe(false);

    const restored = applySquare1Scramble("/ /");
    expect(restored).toEqual(createSolvedSquare1());
  });

  it("preserves cubeshape on (1, 0) / and (0, -1) /", () => {
    const afterU = applySquare1Scramble("(1, 0) /");
    expect(isLayerCubeShape(afterU.u)).toBe(true);
    expect(isLayerCubeShape(afterU.d)).toBe(true);

    const afterD = applySquare1Scramble("(0, -1) /");
    expect(isLayerCubeShape(afterD.u)).toBe(true);
    expect(isLayerCubeShape(afterD.d)).toBe(true);
  });

  it("handles a full WCA Square-1 scramble without losing pieces", () => {
    const scramble =
      "(0, -1) / (0, 3) / (4, -2) / (3, 0) / (-1, -4) / (0, -3) / (-2, 0) / (-3, -3) / (-5, 0) / (-2, 0) / (-4, 0) / (6, -3)";
    const state = applySquare1Scramble(scramble);
    const uPieces = extractLayerPieces(state.u);
    const dPieces = extractLayerPieces(state.d);

    // Total slots across all extracted pieces must always equal 12 per layer
    const sumSlots = (pieces: ReturnType<typeof extractLayerPieces>) =>
      pieces.reduce((acc, p) => acc + (p.isCorner ? 2 : 1), 0);
    expect(sumSlots(uPieces)).toBe(12);
    expect(sumSlots(dPieces)).toBe(12);
  });
});
