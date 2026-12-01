import type { FC } from 'react';
import { ChalkBox, ChalkDisc, ChalkShape, Glow } from './parts.tsx';
import { spread } from './sceneryParts.tsx';
import type { ColorsOf } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'medieval-study'>;
type Props = Readonly<{ colors: Colors }>;

// The study room of a Bologna school, drawn in units standing on (0, 0) (the window and the board on their centers).
// No legible writing anywhere: pages and sheets carry only faint lines and simple figures.

/** A tall round-headed window in two lights with a little column, the sky behind and its daylight. */
export const ArchedWindow: FC<Props> = ({ colors }) => (
  <g>
    <Glow id="study-window-glow" x={0} y={0} radius={340} color={colors.light} opacity={0.7} />
    <ChalkShape path="M -100 160 V -60 Q -100 -170 0 -170 Q 100 -170 100 -60 V 160 Z" fill={colors.wood} chalk={{ seed: 'study-window', width: 5 }} />
    <path d="M -80 146 V -50 Q -80 -96 -44 -96 Q -10 -96 -10 -50 V 146 Z M 10 146 V -50 Q 10 -96 44 -96 Q 80 -96 80 -50 V 146 Z" fill={colors.sky} />
    <path d="M -80 60 H -10 M 10 60 H 80" stroke={colors.light} strokeWidth={6} opacity={0.8} />
    <ChalkDisc x={0} y={-128} radius={18} fill={colors.sky} chalk={{ seed: 'study-oculus', width: 3 }} />
    <ChalkBox x={-118} y={158} width={236} height={22} fill={colors.woodTop} chalk={{ seed: 'study-sill', width: 4 }} />
  </g>
);

// A sheet pinned at its top corners, `wide` × `high` units from its top left corner, slightly tilted by `tilt` degrees.
const Sheet: FC<Readonly<{ colors: Colors; at: readonly [number, number, number]; seed: string }>> = ({ colors, at: [x, y, tilt], seed }) => (
  <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
    <ChalkBox x={0} y={0} width={70} height={92} fill={colors.paper} chalk={{ seed, width: 3 }} />
    <path d="M 12 24 H 58 M 12 40 H 52 M 12 56 H 58 M 12 72 H 40" stroke={colors.ink} strokeWidth={3} opacity={0.35} />
    <path d="M 8 6 h 6 v 6 h -6 Z M 56 6 h 6 v 6 h -6 Z" fill={colors.leather} />
  </g>
);

/** A wooden board on the wall where the result sheets get pinned: three now, room for more. */
export const PinBoard: FC<Props> = ({ colors }) => (
  <g>
    <ChalkBox x={-170} y={-100} width={340} height={200} corner={6} fill={colors.board} chalk={{ seed: 'study-board', width: 5 }} />
    <path d="M -170 -100 H 170 V 100 H -170 Z" fill="none" stroke={colors.wood} strokeWidth={14} />
    <path d={spread(5, -110, 110).map((x) => `M ${x} -90 V 90`).join(' ')} stroke={colors.wood} strokeWidth={2} opacity={0.3} />
    <Sheet colors={colors} at={[-148, -76, -3]} seed="study-sheet1" />
    <Sheet colors={colors} at={[-60, -70, 2]} seed="study-sheet2" />
    <Sheet colors={colors} at={[28, -78, -1]} seed="study-sheet3" />
    <path d="M 128 -60 h 6 v 6 h -6 Z M 128 10 h 6 v 6 h -6 Z" fill={colors.leather} opacity={0.7} />
  </g>
);

// The books on one shelf: x, width, height and color (0 leather, 1 cloth, 2 wood) of each spine; standing on y = 0.
const SPINES = [[-120, 34, 92, 0], [-84, 28, 80, 1], [-54, 38, 100, 0], [-14, 24, 74, 2], [12, 34, 88, 1]] as const;

const Spines: FC<Readonly<{ colors: Colors; y: number }>> = ({ colors, y }) => (
  <g transform={`translate(0 ${y})`}>
    {SPINES.map(([x, wide, high, tone]) => <rect key={x} x={x} y={-high} width={wide} height={high} fill={[colors.leather, colors.cloth, colors.wood][tone]} />)}
    <path d="M 56 0 h 74 v -18 h -74 Z M 62 -18 h 64 v -16 h -64 Z" fill={colors.leather} stroke={colors.paper} strokeWidth={2} />
  </g>
);

// Rolled parchments seen end-on in a rack: circles on the bottom shelf.
const ROLLS = [[-110, -36], [-76, -36], [-42, -36], [-93, -68], [-59, -68], [26, -36], [60, -36], [94, -36], [43, -68], [77, -68], [-110, -130], [-76, -130], [26, -130]] as const;

/** A tall bookcase: two shelves of books and a rack of rolled parchments. */
export const Bookcase: FC<Props> = ({ colors }) => (
  <g>
    <ChalkBox x={-150} y={-500} width={300} height={500} fill={colors.wood} chalk={{ seed: 'study-bookcase', width: 5 }} />
    <path d="M -132 -480 H 132 V -16 H -132 Z" fill={colors.ink} opacity={0.75} />
    <path d="M -132 -330 H 132 M -132 -170 H 132" stroke={colors.woodTop} strokeWidth={14} />
    <Spines colors={colors} y={-337} />
    <Spines colors={colors} y={-177} />
    <path d="M -132 -100 H 132 M -10 -170 V -16" stroke={colors.woodTop} strokeWidth={8} />
    {ROLLS.map(([x, y]) => <ChalkDisc key={`${x}${y}`} x={x} y={y} radius={15} fill={colors.paper} chalk={{ seed: `study-roll${x}${y}`, width: 2 }} />)}
    <path d={ROLLS.map(([x, y]) => `M ${x + 6} ${y} A 6 6 0 1 0 ${x} ${y + 6}`).join(' ')} stroke={colors.leather} strokeWidth={3} fill="none" />
    <path d="M -168 -500 H 168 V -520 H -168 Z" fill={colors.woodTop} />
  </g>
);

/** The copying desk: a cabinet under a sloped top with an open book, the inkpot and quill on its side shelf, a stool. */
export const CopyDesk: FC<Props> = ({ colors }) => (
  <g>
    <ChalkBox x={-90} y={-150} width={180} height={150} fill={colors.wood} chalk={{ seed: 'study-desk-base', width: 4 }} />
    <path d="M -70 -130 H 70 V -20 H -70 Z" fill="none" stroke={colors.woodTop} strokeWidth={6} />
    <ChalkShape path="M -110 -150 H 110 L 94 -236 H -94 Z" fill={colors.woodTop} chalk={{ seed: 'study-desk', width: 4 }} />
    <path d="M -72 -162 L -62 -224 Q -32 -232 0 -220 L 0 -158 Q -36 -170 -72 -162 Z M 72 -162 L 62 -224 Q 32 -232 0 -220 L 0 -158 Q 36 -170 72 -162 Z" fill={colors.paper} stroke={colors.leather} strokeWidth={3} />
    <path d="M -56 -184 L -14 -180 M -54 -198 L -14 -194 M 14 -180 L 56 -184 M 14 -194 L 54 -198" stroke={colors.ink} strokeWidth={2} opacity={0.35} />
    <ChalkBox x={90} y={-170} width={60} height={12} fill={colors.wood} chalk={{ seed: 'study-side', width: 3 }} />
    <ChalkShape path="M 104 -194 H 132 L 136 -170 H 100 Z" fill={colors.ink} chalk={{ seed: 'study-inkpot', width: 3 }} />
    <path d="M 120 -194 Q 140 -244 166 -262 Q 152 -226 124 -194" fill={colors.paper} stroke={colors.ink} strokeWidth={2} />
    <path d="M -150 -40 V 40 M -96 -40 V 40" stroke={colors.wood} strokeWidth={12} />
    <ChalkBox x={-166} y={-54} width={86} height={18} fill={colors.woodTop} chalk={{ seed: 'study-stool', width: 3 }} />
  </g>
);

/** A long school bench for a front corner; its inner side on +x. */
export const Bench: FC<Props> = ({ colors }) => (
  <g>
    <path d="M 10 -100 V 0 M 170 -100 V 0 M 10 -40 H 170" stroke={colors.wood} strokeWidth={16} />
    <ChalkShape path="M -60 -126 H 190 L 206 -104 V -90 H -60 Z" fill={colors.woodTop} chalk={{ seed: 'study-bench', width: 4 }} />
    <path d="M 40 -130 h 70 v -14 h -70 Z" fill={colors.leather} />
  </g>
);
