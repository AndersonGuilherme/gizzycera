import type { FC } from 'react';
import type { Rectangle } from '../../../domain/layout/Box.ts';
import { PAPER_LOOKS, type PaperLook } from '../../../domain/insert/insertPapers.ts';
import type { InsertPaper as Paper } from '../../../domain/script/Insert.ts';
import { SeededNoise } from '../../../domain/values/SeededNoise.ts';

type Size = Readonly<{ width: number; height: number }>;
type Drawn = Readonly<{ look: PaperLook; size: Size; area: Rectangle }>;

const MARKS = 14;
const RULE_GAP = 72;

// Soft chalk dust on a board: wide pale ellipses, barely there.
const Smudges: FC<Drawn> = ({ look, size }) => {
  const noise = SeededNoise.for('board');
  return (
    <>{Array.from({ length: MARKS }, (_unused, index) => (
      <ellipse key={index} cx={noise.fraction(index) * size.width} cy={noise.fraction(index + MARKS) * size.height} rx={90 + 160 * noise.fraction(index + 2 * MARKS)} ry={18 + 30 * noise.fraction(index + 3 * MARKS)} fill={look.mark} opacity={0.18} />
    ))}</>
  );
};

// The wood's grain: long gentle waves across the frame.
const Grain: FC<Drawn> = ({ look, size }) => (
  <>{Array.from({ length: MARKS }, (_unused, index) => {
    const y = ((index + 0.5) * size.height) / MARKS;
    const bend = 10 + (index % 3) * 6;
    return <path key={index} d={`M0 ${y} C ${size.width / 3} ${y - bend}, ${(2 * size.width) / 3} ${y + bend}, ${size.width} ${y}`} stroke={look.mark} strokeWidth={3} fill="none" opacity={0.45} />;
  })}</>
);

// Short fibres scattered over a parchment or a sheet.
const Fibres: FC<Drawn> = ({ look, size }) => {
  const noise = SeededNoise.for('fibres');
  return (
    <>{Array.from({ length: 3 * MARKS }, (_unused, index) => {
      const [x, y] = [noise.fraction(index) * size.width, noise.fraction(index + 100) * size.height];
      return <path key={index} d={`M${x} ${y} q 14 ${-4 + 8 * noise.fraction(index + 200)} 30 0`} stroke={look.mark} strokeWidth={2} fill="none" opacity={0.6} />;
    })}</>
  );
};

// A form's ruled lines and its margin rule, inside the insert's area.
const Rules: FC<Drawn> = ({ look, area }) => (
  <>
    {Array.from({ length: Math.floor(area.height / RULE_GAP) }, (_unused, index) => (
      <line key={index} x1={area.x} x2={area.x + area.width} y1={area.y + (index + 1) * RULE_GAP} y2={area.y + (index + 1) * RULE_GAP} stroke={look.mark} strokeWidth={2} opacity={0.7} />
    ))}
    <line x1={area.x + 40} x2={area.x + 40} y1={area.y} y2={area.y + area.height} stroke={look.mark} strokeWidth={3} opacity={0.7} />
  </>
);

// A lens: the round field of view over the dark of the tube.
const Field: FC<Drawn> = ({ look, size, area }) => {
  const radius = Math.min(area.width, area.height) / 2;
  const [cx, cy] = [area.x + area.width / 2, area.y + area.height / 2];
  return (
    <>
      <path d={`M0 0 H${size.width} V${size.height} H0 Z M${cx - radius} ${cy} a ${radius} ${radius} 0 1 0 ${2 * radius} 0 a ${radius} ${radius} 0 1 0 ${-2 * radius} 0 Z`} fill={look.edge} fillRule="evenodd" />
      <circle cx={cx} cy={cy} r={radius} fill="none" stroke={look.mark} strokeWidth={8} opacity={0.8} />
    </>
  );
};

const PATTERNS: Readonly<Record<PaperLook['pattern'], FC<Drawn>>> = { smudges: Smudges, grain: Grain, fibres: Fibres, rules: Rules, field: Field };

const Vignette: FC<Readonly<{ look: PaperLook; id: string }>> = ({ look, id }) => (
  <defs>
    <radialGradient id={id} cx="50%" cy="50%" r="75%">
      <stop offset="60%" stopColor={look.base} stopOpacity={0} />
      <stop offset="100%" stopColor={look.edge} stopOpacity={0.9} />
    </radialGradient>
  </defs>
);

/** The insert's paper, filling the frame (mid-tone, no flash): its colour, its edges and its pattern. */
export const InsertPaper: FC<Readonly<{ paper: Paper; size: Size; area: Rectangle }>> = ({ paper, size, area }) => {
  const look = PAPER_LOOKS[paper];
  const Pattern = PATTERNS[look.pattern];
  const id = `insert-paper-${paper}`;
  return (
    <svg width={size.width} height={size.height} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Vignette look={look} id={id} />
      <rect width={size.width} height={size.height} fill={look.base} />
      <rect width={size.width} height={size.height} fill={`url(#${id})`} />
      <Pattern look={look} size={size} area={area} />
    </svg>
  );
};
