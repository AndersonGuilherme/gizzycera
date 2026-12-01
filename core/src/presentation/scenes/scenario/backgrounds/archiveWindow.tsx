import type { FC } from 'react';
import type { ARCHIVE_ROOM_PALETTE } from '../../../../domain/scenario/palettes/archiveRoomPalette.ts';
import { useSceneClock } from '../../lesson/sceneClock.ts';
import { BolognaPalace } from './bolognaPalace.tsx';
import { ChalkBox, Placed } from './parts.tsx';

export type ArchiveColors = Readonly<Record<keyof typeof ARCHIVE_ROOM_PALETTE, string>>;
type Props = Readonly<{ colors: ArchiveColors }>;

const CHIMNEYS = [
  { x: 75, top: 146 },
  { x: 125, top: 127, phase: 0.2 },
  { x: 570, top: 132 },
  { x: 620, top: 99, phase: 0.64 },
  { x: 663, top: 163 },
] as const;

const Smoke: FC<Readonly<{ color: string; phase: number }>> = ({ color, phase }) => {
  const { frame, fps } = useSceneClock();
  const time = frame / fps.value();
  return (
    <g fill={color}>
      {[0, 1, 2, 3].map((index) => {
        const age = (phase + index / 4 + time / 13) % 1;
        const x = 4 + 52 * age + 2.5 * Math.sin(age * Math.PI * 2 + phase);
        return <ellipse key={index} cx={x} cy={-7 - 76 * age} rx={5 + 17 * age} ry={3 + 7 * age} opacity={0.33 * Math.sin(Math.PI * age)} />;
      })}
    </g>
  );
};

const Chimneys: FC<Props> = ({ colors }) => (
  <>
    {CHIMNEYS.map((chimney) => (
      <g key={chimney.x} transform={`translate(${chimney.x} ${chimney.top})`}>
        {'phase' in chimney && <Smoke color={colors.smoke} phase={chimney.phase} />}
        <path d="M -9 1 H 9 L 11 121 H -11 Z" fill={colors.chimney} />
        <path d="M -10 13 H 9 M -10 29 H 9 M -10 45 H 10 M -10 61 H 10 M -10 77 H 10 M 0 13 V 29 M -3 29 V 45 M 2 45 V 61" stroke={colors.roof} strokeWidth={2} opacity={0.8} />
        <path d="M -13 0 H 13 V 7 H -13 Z" fill={colors.roof} />
      </g>
    ))}
  </>
);

const Square: FC<Props> = ({ colors }) => (
  <svg x={12} y={12} width={696} height={366} viewBox="0 0 696 366" overflow="hidden">
    <rect width={696} height={366} fill={colors.sky} />
    <Chimneys colors={colors} />
    <path d="M 0 238 L 97 199 219 229 501 232 605 193 696 218 V 307 H 0 Z" fill={colors.roof} />
    <path d="M 0 263 L 141 253 233 280 493 280 696 241 V 366 H 0 Z" fill={colors.paving} />
    <path d="M 0 333 H 696 M 38 364 H 653 M 197 306 H 537 M 157 366 L 285 287 M 576 366 L 430 287" stroke={colors.roof} strokeWidth={2.5} opacity={0.46} />
    <Placed x={353} y={302} scale={0.63}><BolognaPalace colors={colors} /></Placed>
  </svg>
);

export const ArchiveWindow: FC<Props> = ({ colors }) => (
  <>
    <ChalkBox x={0} y={0} width={720} height={390} corner={4} fill={colors.metal} chalk={{ seed: 'archive-window', width: 4, color: colors.seam }} />
    <Square colors={colors} />
    <path d="M 190 12 V 378 M 525 12 V 378 M 12 126 H 708" stroke={colors.metal} strokeWidth={7} opacity={0.84} />
    <path d="M -9 380 H 729 V 395 H -9 Z" fill={colors.shelf} />
  </>
);
