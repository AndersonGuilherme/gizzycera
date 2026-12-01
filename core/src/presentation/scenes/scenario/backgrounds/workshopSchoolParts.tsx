import type { FC } from 'react';
import type { BOLOGNA_PALETTES } from '../../../../domain/scenario/palettes/bolognaPalettes.ts';
import { BolognaPalace } from './bolognaPalace.tsx';
import { ChalkBox, ChalkShape, Glow, Placed } from './parts.tsx';

export type SchoolColors = Readonly<Record<keyof (typeof BOLOGNA_PALETTES)['workshop-school'], string>>;
type Painted = Readonly<{ colors: SchoolColors }>;

// The bare room of the workshop-school, drawn in units (the window, the board and the shelves on their centers, the
// door standing on (0, 0)). Nothing legible: the board carries only faint wiped strokes.

const WINDOW = 'M -156 104 V -38 Q -156 -99 0 -132 Q 156 -99 156 -38 V 104 Z';
const REVEAL = 'M -176 116 V -40 Q -176 -114 0 -152 Q 176 -114 176 -40 V 116 H 156 V -38 Q 156 -99 0 -132 Q -156 -99 -156 -38 V 116 Z';

// An open plank shutter hinged on the window's side, `side` -1 for the left one.
const Shutter: FC<Painted & Readonly<{ side: -1 | 1 }>> = ({ colors, side }) => (
  <g transform={`scale(${side} 1)`}>
    <ChalkShape path="M 180 -60 L 236 -82 V 112 L 180 104 Z" fill={colors.timber} chalk={{ seed: `school-shutter${side}`, width: 4 }} />
    <path d="M 190 -40 L 228 -54 M 190 70 L 228 76 M 208 -66 V 106" stroke={colors.shelfShade} strokeWidth={5} opacity={0.7} />
  </g>
);

/** Window facing the same invented palace as the square, deep in the wall, its shutters open; daylight around it. */
export const PalaceWindow: FC<Painted> = ({ colors }) => (
  <>
    <Glow id="school-window-glow" x={0} y={0} radius={360} color={colors.light} opacity={0.5} />
    <ChalkShape path={WINDOW} fill={colors.sky} chalk={{ seed: 'school-window', width: 8, color: colors.timber }} />
    <Placed x={10} y={94} scale={0.42}><BolognaPalace colors={colors} /></Placed>
    <path d="M -148 92 H 148" stroke={colors.palaceShade} strokeWidth={5} />
    <path d={REVEAL} fill={colors.wallTop} />
    <path d="M -176 -40 Q -176 -114 0 -152 L 0 -132 Q -156 -99 -156 -38 V 116 H -176 Z" fill={colors.shelfShade} opacity={0.25} />
    <Shutter colors={colors} side={-1} />
    <Shutter colors={colors} side={1} />
    <path d="M -175 103 H 175 L 196 117 H -195 Z" fill={colors.light} />
    <path d="M -195 117 H 196 V 130 H -195 Z" fill={colors.timber} />
  </>
);

// Faint wiped strokes on the board: wavy rows, a line of hills and a few rays, no letters or numbers.
const STROKES = 'M -118 -40 q 14 -10 28 0 t 28 0 t 28 0 M -118 4 q 12 -8 24 0 t 24 0 t 24 0 t 24 0 M 20 30 q 24 -44 48 -10 q 20 -26 50 4 M 74 -40 l 10 -10 m 6 10 h 14 m -24 -24 v -14';

/** The plank board on the wall, pegs along its top, faint wiped strokes and a ledge with a chalk stub. */
export const Board: FC<Painted> = ({ colors }) => (
  <>
    <ChalkBox x={-153} y={-80} width={306} height={161} fill={colors.timber} chalk={{ seed: 'school-board-frame', width: 4 }} />
    <rect x={-141} y={-69} width={282} height={139} fill={colors.board} />
    <path d="M -140 -24 Q -4 -20 140 -26 M -140 22 Q -15 17 140 22" stroke={colors.timber} strokeWidth={2} opacity={0.38} fill="none" />
    <path d={STROKES} stroke={colors.lime} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.4} />
    <path d="M -110 -76 h 8 v 8 h -8 Z M -4 -76 h 8 v 8 h -8 Z M 102 -76 h 8 v 8 h -8 Z" fill={colors.shelfShade} />
    <path d="M -159 74 H 159 V 84 H -159 Z" fill={colors.shelfShade} />
    <path d="M 96 74 h 22 v -7 h -22 Z" fill={colors.lime} />
  </>
);

// What stands on the shelves: a jug and a bowl on the top one, rolled cloth on the middle one, a candle stub below.
const ShelfThings: FC<Painted> = ({ colors }) => (
  <>
    <path d="M -70 -88 Q -78 -104 -64 -110 Q -66 -130 -52 -138 H -40 Q -26 -130 -28 -110 Q -14 -104 -22 -88 Z M 10 -88 Q 12 -104 34 -104 Q 56 -104 58 -88 Z" fill={colors.clay} />
    <path d="M -56 -138 H -36" stroke={colors.shelfShade} strokeWidth={4} />
    <path d="M -64 -23 h 60 a 12 14 0 0 0 0 -28 h -60 a 12 14 0 0 0 0 28 Z M 6 -23 h 60 a 12 14 0 0 0 0 -28 h -60 a 12 14 0 0 0 0 28 Z" fill={colors.lime} stroke={colors.seam} strokeWidth={2} />
    <path d="M 30 42 v -26 h 12 v 26 Z" fill={colors.lime} />
    <path d="M 36 16 q -5 -8 0 -14 q 5 6 0 14 Z M 18 42 h 36" fill={colors.light} stroke={colors.shelfShade} strokeWidth={3} />
  </>
);

/** Three wall shelves on brackets, with a few plain things on them. */
export const Shelves: FC<Painted> = ({ colors }) => (
  <>
    <path d="M -79 -101 V 73 M 79 -101 V 73" fill="none" stroke={colors.shelfShade} strokeWidth={10} />
    <ShelfThings colors={colors} />
    {[-88, -23, 42].map((y) => (
      <g key={y}>
        <path d={`M -100 ${y} H 100 L 84 ${y + 11} H -100 Z`} fill={colors.timber} />
        <path d={`M -82 ${y + 11} v 17 l 18 -17 Z M 80 ${y + 11} v 17 l -18 -17 Z`} fill={colors.shelfShade} />
      </g>
    ))}
  </>
);

/** The plank door the benches come in through: round-headed, two iron straps, a ring; standing on (0, 0). */
export const Door: FC<Painted> = ({ colors }) => (
  <>
    <ChalkShape path="M -104 0 V -250 Q -104 -330 0 -340 Q 104 -330 104 -250 V 0 Z" fill={colors.wallTop} chalk={{ seed: 'school-door-frame', width: 5 }} />
    <ChalkShape path="M -86 0 V -246 Q -86 -312 0 -320 Q 86 -312 86 -246 V 0 Z" fill={colors.timber} chalk={{ seed: 'school-door', width: 4 }} />
    <path d="M -44 -308 V 0 M 0 -320 V 0 M 44 -308 V 0" stroke={colors.shelfShade} strokeWidth={3} opacity={0.6} />
    <path d="M -86 -230 H 60 M -86 -80 H 60" stroke={colors.seam} strokeWidth={12} strokeLinecap="round" />
    <circle cx={56} cy={-150} r={12} fill="none" stroke={colors.seam} strokeWidth={5} />
  </>
);

// Where the plaster fell: a ragged outline around (0, 0), and the brick courses showing through it.
const SCAR = 'M -92 -10 L -70 -44 L -30 -38 L -8 -58 L 40 -50 L 66 -30 L 96 -26 L 84 8 L 52 18 L 30 42 L -20 36 L -46 20 L -84 22 Z';
const COURSES = 'M -88 -30 H 80 M -92 -6 H 92 M -80 18 H 70 M -50 -54 v 24 M 10 -54 v 24 M 60 -30 v 24 M -30 -30 v 24 M 30 -6 v 24 M -60 -6 v 24 M 0 18 v 22';

/** A patch of bare brick where the plaster fell, its edge a little lighter than the wall. */
export const BrickScar: FC<Painted> = ({ colors }) => (
  <>
    <path d={SCAR} fill={colors.lime} transform="scale(1.08)" opacity={0.8} />
    <path d={SCAR} fill={colors.brick} />
    <path d={COURSES} stroke={colors.palaceShade} strokeWidth={3} opacity={0.55} fill="none" />
  </>
);
