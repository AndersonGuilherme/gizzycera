import type { FC } from 'react';
import type { Emblem } from '../../../domain/series/Series.ts';

export type EmblemProps = Readonly<{ color: string }>;

const shape = (path: string): FC<EmblemProps> => ({ color }) => <path d={path} fill={color} />;

/** Simple shapes drawn for us, on a 100 x 100 canvas: a series picks one, the title card and the gauges draw it. */
export const EMBLEM_SHAPES: Readonly<Record<Emblem, FC<EmblemProps>>> = {
  star: shape('M50 6 L61 37 L94 38 L68 58 L77 90 L50 71 L23 90 L32 58 L6 38 L39 37 Z'),
  kite: shape('M50 4 L88 40 L50 80 L12 40 Z M50 80 C46 90 56 92 52 98 L48 98 C52 92 42 90 50 80 Z'),
  cloud: shape('M26 80 C10 80 6 58 24 54 C22 34 48 26 58 42 C74 30 94 46 84 62 C96 66 92 80 78 80 Z'),
  leaf: shape('M50 6 C90 30 90 70 50 94 C10 70 10 30 50 6 Z'),
  bolt: shape('M58 4 L20 56 L44 56 L36 96 L80 40 L54 40 Z'),
  heart: shape('M50 90 C10 60 6 30 26 20 C40 14 50 24 50 32 C50 24 60 14 74 20 C94 30 90 60 50 90 Z'),
  moon: shape('M66 8 C30 12 14 44 28 72 C42 98 80 92 92 68 C60 76 44 40 66 8 Z'),
  wave: shape('M4 50 C20 26 36 26 50 50 C64 74 80 74 96 50 L96 76 C80 98 64 98 50 76 C36 54 20 54 4 76 Z'),
};

type DrawingProps = Readonly<{ emblem: Emblem; color: string; size: number; scale?: number }>;

/** One emblem as an SVG of `size` px, drawn `scale` times as big from its centre. */
export const EmblemDrawing: FC<DrawingProps> = ({ emblem, color, size, scale = 1 }) => {
  const Shape = EMBLEM_SHAPES[emblem];
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ transform: `scale(${scale})`, transformOrigin: '50% 50%', display: 'block' }} aria-hidden="true">
      <Shape color={color} />
    </svg>
  );
};
