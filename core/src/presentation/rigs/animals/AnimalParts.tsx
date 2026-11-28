import type { FC, ReactNode } from 'react';
import { ChalkStroke } from '../../../domain/drawing/ChalkStroke.ts';
import { Silhouette } from '../../../domain/drawing/Silhouette.ts';
import { ChalkLine } from '../../drawing/ChalkLine.tsx';
import { shade, useSvgId } from '../svg.ts';
import { CHALK_WIDTH } from './animalLook.ts';

/**
 * Who is drawn (its id seeds the chalk line), whether it has the chalk outline, and how wide that line is (a much
 * smaller drawing has a finer one; absent: `CHALK_WIDTH`).
 */
export type Chalked = Readonly<{ id: string; chalk: boolean; chalkWidth?: number }>;
type PartProps = Readonly<{ look: Chalked; path: string; part: string; fill: string; side?: -1 | 1; children?: ReactNode }>;

const OUTLINES = new Map<string, Silhouette>();
/** A design path as an outline, parsed once. */
export const outlineOf = (path: string): Silhouette => OUTLINES.get(path) ?? OUTLINES.set(path, Silhouette.parse(path)).get(path)!;

/** One part of an animal: flat fill, what goes on it (accent patches, clipped to it), then its chalk outline. */
export const Part: FC<PartProps> = ({ look, path, part, fill, side, children }) => {
  const clip = useSvgId('part');
  return (
    <g>
      <clipPath id={clip}><path d={path} /></clipPath>
      <path d={path} fill={fill} />
      {children && <g clipPath={`url(#${clip})`}>{children}</g>}
      {look.chalk && <ChalkLine outline={outlineOf(path)} seed={ChalkStroke.seed(look.id, part, side)} width={look.chalkWidth ?? CHALK_WIDTH} />}
    </g>
  );
};

/** The side away from the light a little darker: a thick ring offset up and back, clipped to the part it is drawn in. */
export const Shade: FC<Readonly<{ path: string; coat: string }>> = ({ path, coat }) => {
  const points = outlineOf(path).points(12);
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  const [width, height] = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  const center = { x: Math.min(...xs) + width * 0.4, y: Math.min(...ys) + height * 0.36 };
  return <ellipse cx={center.x} cy={center.y} rx={width * 0.68} ry={height * 0.74} fill="none" stroke={shade(coat, -0.14)} strokeWidth={Math.min(width, height) * 0.4} opacity={0.8} />;
};
