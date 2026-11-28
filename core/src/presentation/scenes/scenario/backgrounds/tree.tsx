import type { FC, ReactNode } from 'react';
import { ChalkDisc, ChalkShape } from './parts.tsx';

type TreeProps = Readonly<{ trunk: string; leaves: string; shade: string; height?: number; seed?: string; sway?: number }>;

const Turned: FC<Readonly<{ degrees: number; y: number; children: ReactNode }>> = ({ degrees, y, children }) => (
  <g transform={degrees === 0 ? undefined : `rotate(${degrees} 0 ${y})`}>{children}</g>
);

/**
 * A round-crowned tree standing on (0, 0), `height` units tall, with chalk on the trunk and the crown. In the wind it
 * leans by `sway` degrees: the trunk (with its branches) by a third of it around its foot, the crown by all of it.
 */
export const Tree: FC<TreeProps> = ({ trunk, leaves, shade, height = 600, seed = 'tree', sway = 0 }) => {
  const crown = height * 0.42;
  const chalk = (part: string) => ({ seed: `${seed}-${part}`, width: 6 });
  return (
    <Turned degrees={sway * 0.3} y={0}>
      <ChalkShape path={`M -22 0 L -14 ${-height * 0.6} L 14 ${-height * 0.6} L 22 0 Z`} fill={trunk} chalk={chalk('trunk')} />
      <path d={`M -10 ${-height * 0.45} L -70 ${-height * 0.7} M 8 ${-height * 0.5} L 80 ${-height * 0.75}`} stroke={trunk} strokeWidth={14} strokeLinecap="round" />
      <Turned degrees={sway * 0.7} y={-height * 0.6}>
        <circle cx={-crown * 0.45} cy={-height + crown * 0.9} r={crown * 0.62} fill={shade} />
        <circle cx={crown * 0.5} cy={-height + crown * 0.95} r={crown * 0.6} fill={shade} />
        <ChalkDisc x={0} y={-height + crown * 0.6} radius={crown * 0.7} fill={leaves} chalk={chalk('crown')} />
        <circle cx={-crown * 0.55} cy={-height + crown * 1.15} r={crown * 0.45} fill={leaves} />
        <circle cx={crown * 0.6} cy={-height + crown * 1.2} r={crown * 0.42} fill={leaves} />
      </Turned>
    </Turned>
  );
};
