"use client";

import * as React from "react";
import {
  applySquare1Scramble,
  extractLayerPieces,
  SQ1_COLOR_HEX,
  type Sq1FaceColor,
  type Sq1LayerPiece,
  type Sq1State,
} from "@/domain/puzzles/square1";

interface Square1PreviewProps {
  scramble: string;
  mode: "2D" | "3D";
}

const DEG_TO_RAD = Math.PI / 180;
const R_EDGE = 1 / Math.cos(15 * DEG_TO_RAD); // ~1.03528 so cubeshape edges align to +-1
const R_CORNER = Math.SQRT2; // ~1.41421 so cubeshape corners hit (+-1, +-1)

function polar2D(angleDeg: number, radius: number, flipY = false): [number, number] {
  const rad = angleDeg * DEG_TO_RAD;
  const x = Math.cos(rad) * radius;
  const y = Math.sin(rad) * radius * (flipY ? -1 : 1);
  return [x, y];
}

function pointsAttr(pts: Array<[number, number]>, cx: number, cy: number, scale: number): string {
  return pts
    .map(([x, y]) => `${(cx + x * scale).toFixed(2)},${(cy + y * scale).toFixed(2)}`)
    .join(" ");
}

function Layer2D({
  pieces,
  cx,
  cy,
  scale,
  flipY,
  label,
}: {
  pieces: Sq1LayerPiece[];
  cx: number;
  cy: number;
  scale: number;
  flipY: boolean;
  label: "U" | "D";
}) {
  const outerRim = 1.24;
  const sliceA = polar2D(-75, R_CORNER * 1.15, flipY);
  const sliceB = polar2D(105, R_CORNER * 1.15, flipY);

  return (
    <g>
      {pieces.map((piece) => {
        const a0 = -75 + piece.startSlot * 30;
        const faceHex = SQ1_COLOR_HEX[piece.faceColor];

        if (!piece.isCorner) {
          const p0 = polar2D(a0, R_EDGE, flipY);
          const p1 = polar2D(a0 + 30, R_EDGE, flipY);
          const o0 = polar2D(a0, R_EDGE * outerRim, flipY);
          const o1 = polar2D(a0 + 30, R_EDGE * outerRim, flipY);
          const sideHex = SQ1_COLOR_HEX[piece.sideColors[0]];

          return (
            <g key={`${label}-${piece.pieceId}-${piece.startSlot}`}>
              <polygon
                points={pointsAttr([p0, p1, o1, o0], cx, cy, scale)}
                fill={sideHex}
                stroke="#0f0f12"
                strokeWidth={1.1}
                strokeLinejoin="round"
              />
              <polygon
                points={pointsAttr([[0, 0], p0, p1], cx, cy, scale)}
                fill={faceHex}
                stroke="#0f0f12"
                strokeWidth={1.1}
                strokeLinejoin="round"
              />
            </g>
          );
        }

        const p0 = polar2D(a0, R_EDGE, flipY);
        const pm = polar2D(a0 + 30, R_CORNER, flipY);
        const p1 = polar2D(a0 + 60, R_EDGE, flipY);

        const o0 = polar2D(a0, R_EDGE * outerRim, flipY);
        const om = polar2D(a0 + 30, R_CORNER * outerRim, flipY);
        const o1 = polar2D(a0 + 60, R_EDGE * outerRim, flipY);

        const leadHex = SQ1_COLOR_HEX[piece.sideColors[0]];
        const trailHex = SQ1_COLOR_HEX[piece.sideColors[1]];

        return (
          <g key={`${label}-${piece.pieceId}-${piece.startSlot}`}>
            <polygon
              points={pointsAttr([p0, pm, om, o0], cx, cy, scale)}
              fill={leadHex}
              stroke="#0f0f12"
              strokeWidth={1.1}
              strokeLinejoin="round"
            />
            <polygon
              points={pointsAttr([pm, p1, o1, om], cx, cy, scale)}
              fill={trailHex}
              stroke="#0f0f12"
              strokeWidth={1.1}
              strokeLinejoin="round"
            />
            <polygon
              points={pointsAttr([[0, 0], p0, pm, p1], cx, cy, scale)}
              fill={faceHex}
              stroke="#0f0f12"
              strokeWidth={1.1}
              strokeLinejoin="round"
            />
          </g>
        );
      })}

      {/* Subtle WCA slice seam line */}
      <line
        x1={cx + sliceA[0] * scale}
        y1={cy + sliceA[1] * scale}
        x2={cx + sliceB[0] * scale}
        y2={cy + sliceB[1] * scale}
        stroke="#0a0a0b"
        strokeOpacity={0.55}
        strokeWidth={1}
        strokeDasharray="2.5 2.5"
      />
    </g>
  );
}

function Square12D({ state }: { state: Sq1State }) {
  const uPieces = React.useMemo(() => extractLayerPieces(state.u), [state.u]);
  const dPieces = React.useMemo(() => extractLayerPieces(state.d), [state.d]);

  return (
    <svg
      viewBox="0 0 240 132"
      className="h-full w-full select-none"
      role="img"
      aria-label="Square-1 2D scramble preview"
    >
      <Layer2D pieces={uPieces} cx={62} cy={66} scale={31} flipY={false} label="U" />
      <Layer2D pieces={dPieces} cx={178} cy={66} scale={31} flipY={true} label="D" />

      {/* Subtle U / D indicators and equator state chip */}
      <text
        x={62}
        y={127}
        textAnchor="middle"
        className="fill-fg-muted font-mono text-[9px]"
      >
        U
      </text>
      <text
        x={178}
        y={127}
        textAnchor="middle"
        className="fill-fg-muted font-mono text-[9px]"
      >
        D
      </text>

      {/* Equator bar indicator */}
      <g transform="translate(120, 66)">
        <rect
          x={-4}
          y={-18}
          width={8}
          height={36}
          rx={2}
          fill={state.equatorFlipped ? SQ1_COLOR_HEX.B : SQ1_COLOR_HEX.F}
          stroke="#0f0f12"
          strokeWidth={1}
        />
        {state.equatorFlipped && (
          <line
            x1={-4}
            y1={0}
            x2={4}
            y2={0}
            stroke="#0f0f12"
            strokeWidth={1.2}
          />
        )}
      </g>
    </svg>
  );
}

// --- Lightweight Interactive 3D Square-1 Renderer ---

type Vec3 = [number, number, number];

interface Face3D {
  vertices: Vec3[];
  fill: string;
  shade: number;
}

function rotatePoint(p: Vec3, yaw: number, pitch: number): Vec3 {
  const [x, y, z] = p;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;

  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = y * cp - z1 * sp;
  const z2 = y * sp + z1 * cp;

  return [x1, y2, z2];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace("#", "");
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Maps 2D top-down polar coordinates to 3D world space:
 * +X = Right (0 deg), +Z = Front (+90 deg), -Z = Back (-90 deg), +Y = Up.
 */
function polar3D(angleDeg: number, radius: number, y: number): Vec3 {
  const rad = angleDeg * DEG_TO_RAD;
  return [Math.cos(rad) * radius, y, Math.sin(rad) * radius];
}

function buildLayerFaces(
  pieces: Sq1LayerPiece[],
  yBottom: number,
  yTop: number,
  isTopLayer: boolean
): Face3D[] {
  const faces: Face3D[] = [];
  const innerDark = "#1b1b20";

  for (const piece of pieces) {
    const a0 = -75 + piece.startSlot * 30;
    const faceHex = SQ1_COLOR_HEX[piece.faceColor];

    const ring2D: Array<[number, number]> = piece.isCorner
      ? [
          [0, 0],
          [a0, R_EDGE],
          [a0 + 30, R_CORNER],
          [a0 + 60, R_EDGE],
        ]
      : [
          [0, 0],
          [a0, R_EDGE],
          [a0 + 30, R_EDGE],
        ];

    const topPts = ring2D.map(([ang, r]) =>
      r === 0 ? ([0, yTop, 0] as Vec3) : polar3D(ang, r, yTop)
    );
    const botPts = ring2D.map(([ang, r]) =>
      r === 0 ? ([0, yBottom, 0] as Vec3) : polar3D(ang, r, yBottom)
    );

    // Top cap (outward normal +Y: reverse winding because +Z is front, +X is right)
    faces.push({
      vertices: [...topPts].reverse(),
      fill: isTopLayer ? faceHex : innerDark,
      shade: 1.0,
    });

    // Bottom cap (outward normal -Y)
    faces.push({
      vertices: botPts,
      fill: isTopLayer ? innerDark : faceHex,
      shade: 1.0,
    });

    // Side quads around perimeter
    const n = ring2D.length;
    for (let i = 0; i < n; i += 1) {
      const next = (i + 1) % n;
      let sideColor = innerDark;
      if (piece.isCorner) {
        if (i === 1) sideColor = SQ1_COLOR_HEX[piece.sideColors[0]];
        if (i === 2) sideColor = SQ1_COLOR_HEX[piece.sideColors[1]];
      } else if (i === 1) {
        sideColor = SQ1_COLOR_HEX[piece.sideColors[0]];
      }

      faces.push({
        vertices: [topPts[i]!, topPts[next]!, botPts[next]!, botPts[i]!],
        fill: sideColor,
        shade: 1.0,
      });
    }
  }

  return faces;
}

function buildEquatorFaces(equatorFlipped: boolean): Face3D[] {
  const faces: Face3D[] = [];
  const yBot = -0.33;
  const yTop = 0.33;
  const innerDark = "#1b1b20";

  // Fixed left piece (front-left slice 105 deg -> UFL corner 135 -> ULB corner 225 -> back-left 285 deg)
  const leftPoly: Vec3[] = [
    polar3D(105, R_EDGE, 0),
    polar3D(135, R_CORNER, 0),
    polar3D(225, R_CORNER, 0),
    polar3D(285, R_EDGE, 0),
  ];
  const leftColors: Array<Sq1FaceColor | null> = ["F", "L", "B", null];

  // Right piece: either square-aligned or rotated 180 deg around slice normal (creating asymmetric kite protrusion)
  const rightPolySolved: Vec3[] = [
    polar3D(285, R_EDGE, 0),
    polar3D(315, R_CORNER, 0),
    polar3D(45, R_CORNER, 0),
    polar3D(105, R_EDGE, 0),
  ];

  // When equator is flipped 180 deg around slice normal (axis at 15 deg / 195 deg),
  // each angle maps to (30 - angle), turning 315->75 (protruding front-right) & 45->-15 (right)
  const rightPoly: Vec3[] = equatorFlipped
    ? [
        polar3D(105, R_EDGE, 0),
        polar3D(75, R_CORNER, 0),
        polar3D(-15, R_CORNER, 0),
        polar3D(285, R_EDGE, 0),
      ].reverse()
    : rightPolySolved;

  const rightColors: Array<Sq1FaceColor | null> = equatorFlipped
    ? ["F", "R", "B", null]
    : ["B", "R", "F", null];

  const extrudeHalf = (
    base: Vec3[],
    sideColors: Array<Sq1FaceColor | null>
  ) => {
    const topPts = base.map(([x, , z]): Vec3 => [x, yTop, z]);
    const botPts = base.map(([x, , z]): Vec3 => [x, yBot, z]);

    faces.push({ vertices: [...topPts].reverse(), fill: innerDark, shade: 1.0 });
    faces.push({ vertices: botPts, fill: innerDark, shade: 1.0 });

    for (let i = 0; i < base.length; i += 1) {
      const next = (i + 1) % base.length;
      const c = sideColors[i];
      faces.push({
        vertices: [topPts[i]!, topPts[next]!, botPts[next]!, botPts[i]!],
        fill: c ? SQ1_COLOR_HEX[c] : innerDark,
        shade: 1.0,
      });
    }
  };

  extrudeHalf(leftPoly, leftColors);
  extrudeHalf(rightPoly, rightColors);

  return faces;
}

function Square13D({ state }: { state: Sq1State }) {
  const [angles, setAngles] = React.useState({ yaw: -0.58, pitch: 0.48 });
  const dragRef = React.useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startYaw: number;
    startPitch: number;
  } | null>(null);

  const allFaces = React.useMemo(() => {
    const uPieces = extractLayerPieces(state.u);
    const dPieces = extractLayerPieces(state.d);
    return [
      ...buildLayerFaces(uPieces, 0.35, 1.0, true),
      ...buildEquatorFaces(state.equatorFlipped),
      ...buildLayerFaces(dPieces, -1.0, -0.35, false),
    ];
  }, [state]);

  const projectedFaces = React.useMemo(() => {
    const cameraDist = 5.4;
    const fovScale = 195;
    const cx = 110;
    const cy = 74;
    const lightDir = normalize([0.45, 0.8, 0.55]);

    const items: Array<{ points: string; fill: string; depth: number }> = [];

    for (const face of allFaces) {
      const rotated = face.vertices.map((v) =>
        rotatePoint(v, angles.yaw, angles.pitch)
      );

      // Compute face normal in view space for backface culling & directional shading
      const e1 = sub(rotated[1]!, rotated[0]!);
      const e2 = sub(rotated[2]!, rotated[0]!);
      const normal = normalize(cross(e1, e2));

      // Perspective camera sits at (0, 0, +cameraDist) looking toward -Z
      let sumX = 0;
      let sumY = 0;
      let sumZ = 0;
      for (const p of rotated) {
        sumX += p[0];
        sumY += p[1];
        sumZ += p[2];
      }
      const n = rotated.length;
      const cx3 = sumX / n;
      const cy3 = sumY / n;
      const cz3 = sumZ / n;

      // View vector from face centroid to camera (0, 0, cameraDist)
      const vx = -cx3;
      const vy = -cy3;
      const vz = cameraDist - cz3;
      const dotView = normal[0] * vx + normal[1] * vy + normal[2] * vz;
      if (dotView <= 0) continue;

      const light =
        0.74 +
        0.26 *
          Math.max(
            0,
            normal[0] * lightDir[0] +
              normal[1] * lightDir[1] +
              normal[2] * lightDir[2]
          );

      const projected = rotated
        .map(([rx, ry, rz]) => {
          const factor = fovScale / (cameraDist - rz);
          return `${(cx + rx * factor).toFixed(1)},${(cy - ry * factor).toFixed(1)}`;
        })
        .join(" ");

      items.push({
        points: projected,
        fill: shadeHex(face.fill, light),
        depth: cz3,
      });
    }

    // Painter's sort: farthest (lowest z) first
    items.sort((a, b) => a.depth - b.depth);
    return items;
  }, [allFaces, angles.pitch, angles.yaw]);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startYaw: angles.yaw,
      startPitch: angles.pitch,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setAngles({
      yaw: dragRef.current.startYaw - dx * 0.014,
      pitch: Math.max(
        -1.35,
        Math.min(1.35, dragRef.current.startPitch + dy * 0.014)
      ),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  return (
    <svg
      viewBox="0 0 220 148"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="h-full w-full select-none touch-none cursor-grab active:cursor-grabbing"
      role="img"
      aria-label="Square-1 interactive 3D scramble preview"
    >
      {projectedFaces.map((face, idx) => (
        <polygon
          key={idx}
          points={face.points}
          fill={face.fill}
          stroke="#0c0c0f"
          strokeWidth={1}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

export function Square1Preview({ scramble, mode }: Square1PreviewProps) {
  const state = React.useMemo(
    () => applySquare1Scramble(scramble),
    [scramble]
  );

  return mode === "3D" ? (
    <Square13D state={state} />
  ) : (
    <Square12D state={state} />
  );
}
