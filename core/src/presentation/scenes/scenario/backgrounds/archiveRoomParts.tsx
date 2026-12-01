import type { FC } from 'react';
import type { ArchiveColors } from './archiveWindow.tsx';
import { ChalkBox, ChalkShape } from './parts.tsx';

type Props = Readonly<{ colors: ArchiveColors }>;
const BOXES = [[12, 56], [72, 43], [120, 48], [172, 59]] as const;

const FileRow: FC<Props & Readonly<{ y: number }>> = ({ colors, y }) => (
  <g transform={`translate(0 ${y})`}>
    {BOXES.map(([x, width], index) => (
      <g key={x} transform={`translate(${x} ${index % 2 ? 14 : 0})`}>
        <ChalkBox x={0} y={0} width={width} height={index % 2 ? 47 : 61} corner={3} fill={index % 2 ? colors.boxPale : colors.box} chalk={{ seed: `archive-box-${x}`, width: 2, color: colors.shelf }} />
        <path d={`M 2 9 H ${width - 2}`} stroke={colors.cabinet} strokeWidth={3} opacity={0.37} />
        <rect x={8} y={19} width={width * 0.5} height={14} rx={2} fill={colors.label} />
        <path d="M 12 24 h 10 m -10 4 h 6" stroke={colors.shelf} strokeWidth={2} opacity={0.65} />
      </g>
    ))}
    <path d="M 7 61 H 237 V 69 H 7 Z" fill={colors.shelf} />
  </g>
);

export const BoxShelves: FC<Props> = ({ colors }) => (
  <>
    <ChalkBox x={0} y={0} width={244} height={387} fill={colors.cabinet} chalk={{ seed: 'archive-shelf', width: 4, color: colors.seam }} />
    {[22, 108, 194, 280].map((y) => <FileRow key={y} y={y} colors={colors} />)}
    <path d="M 6 371 H 237 V 383 H 6 Z" fill={colors.metal} />
  </>
);

export const ReadingTable: FC<Props> = ({ colors }) => (
  <>
    <path d="M -309 -85 H -290 L -310 12 H -329 Z M 290 -85 H 309 L 329 12 H 310 Z M -259 -48 H 260 V -38 H -259 Z" fill={colors.metal} />
    <ChalkShape path="M -298 -104 H 298 L 348 -66 V -52 H -348 V -66 Z" fill={colors.table} chalk={{ seed: 'archive-table', width: 3, color: colors.seam }} />
    <path d="M -298 -104 H 298 L 348 -66 H -348 Z" fill={colors.tableTop} />
    <path d="M -248 -91 H -169 L -159 -76 H -239 Z M 148 -97 H 208 L 225 -86 H 161 Z" fill={colors.label} opacity={0.76} />
    <path d="M -232 -86 H -206 M -226 -81 H -215 M 167 -92 H 200" stroke={colors.shelf} strokeWidth={2} />
  </>
);

/** A plain wall clock with hands and tick marks, no numbers; on its center. */
export const WallClock: FC<Props> = ({ colors }) => (
  <>
    <circle r={46} fill={colors.label} stroke={colors.metal} strokeWidth={7} />
    <path d="M 0 -38 v 8 M 38 0 h -8 M 0 38 v -8 M -38 0 h 8" stroke={colors.cabinet} strokeWidth={4} />
    <path d="M 0 0 V -26 M 0 0 L 18 8" stroke={colors.cabinet} strokeWidth={4} strokeLinecap="round" />
  </>
);

/** A hanging ceiling lamp: a cord and a wide flat shade; hung from (0, 0). */
export const CeilingLamp: FC<Props> = ({ colors }) => (
  <>
    <path d="M 0 0 V 120" stroke={colors.metal} strokeWidth={3} />
    <path d="M -60 150 Q -50 118 0 118 Q 50 118 60 150 Z" fill={colors.metal} />
    <ellipse cy={150} rx={60} ry={8} fill={colors.label} />
  </>
);
