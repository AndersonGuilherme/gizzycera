import type { FC, ReactNode } from 'react';
import { Silhouette, type Point } from '../../domain/drawing/Silhouette.ts';
import type { PartPose, PartPoses } from '../../domain/stage/PartPose.ts';
import { PropFrame } from '../../domain/stage/PropFrame.ts';
import { CHALK, ChalkLine } from '../drawing/ChalkLine.tsx';
import type { PropAsset, PropPart, PropShape } from './PropArt.ts';
import { colorOf, paletteOf, type Palette } from './propPaint.ts';

/**
 * `height` in px of the whole view box; `chalk` is the chalk line width in px; `seed` keeps this instance's wobble
 * apart from another's; `colors` override the slot defaults; `poses` move the parts ('' is the whole item); `only`
 * draws just those parts (with what nests in them, '' the item's own shapes), posed as ever: a lamp's glow alone.
 */
export type PropViewProps = Readonly<{
  asset: PropAsset; height: number; seed: string; chalk: number; colors?: Readonly<Record<string, string>>; poses?: PartPoses; side?: -1 | 1;
  only?: readonly string[];
}>;

type Drawing = Readonly<{ palette: Palette; chalk: number; seed: string; poses: PartPoses; ground: Point; only?: ReadonlySet<string> }>;

// A part is drawn when nothing is picked out, when it is picked, or when it sits inside a part that is.
const isShown = (drawing: Drawing, id: string, inShown: boolean): boolean => inShown || drawing.only === undefined || drawing.only.has(id);

// A line draws in its own paint and width; a filled shape gets the chalk outline unless it turned it off.
function chalkLineOf(shape: PropShape, fill: string, drawing: Drawing): Readonly<{ color: string; width: number }> | undefined {
  if (shape.stroke) return { color: colorOf(shape.stroke.paint, drawing.palette), width: shape.stroke.width };
  return fill !== 'none' && shape.chalk ? { color: CHALK, width: drawing.chalk } : undefined;
}

const ShapeView: FC<Readonly<{ shape: PropShape; drawing: Drawing; seed: string }>> = ({ shape, drawing, seed }) => {
  const fill = colorOf(shape.fill, drawing.palette);
  const line = chalkLineOf(shape, fill, drawing);
  return (
    <g opacity={shape.opacity}>
      {fill !== 'none' && <path d={shape.d} fill={fill} />}
      {line && <ChalkLine outline={Silhouette.parse(shape.d)} seed={seed} width={line.width} color={line.color} />}
    </g>
  );
};

function poseTransform(pose: PartPose | undefined, pivot: Point): string | undefined {
  if (!pose) return undefined;
  const { rotate = 0, dy = 0, scaleX = 1 } = pose;
  return `translate(${pivot.x} ${pivot.y + dy}) rotate(${rotate}) scale(${scaleX} 1) translate(${-pivot.x} ${-pivot.y})`;
}

const Posed: FC<Readonly<{ pose?: PartPose; pivot: Point; children: ReactNode }>> = ({ pose, pivot, children }) => (
  <g transform={poseTransform(pose, pivot)} opacity={pose?.opacity}>{children}</g>
);

const Shapes: FC<Readonly<{ shapes: readonly PropShape[]; part: string; drawing: Drawing }>> = ({ shapes, part, drawing }) => (
  <>{shapes.map((shape, index) => <ShapeView key={index} shape={shape} drawing={drawing} seed={`${drawing.seed}/${part}/${index}`} />)}</>
);

const PartView: FC<Readonly<{ part: PropPart; drawing: Drawing; inShown: boolean }>> = ({ part, drawing, inShown }) => {
  const shown = isShown(drawing, part.id, inShown);
  return (
    <Posed pose={drawing.poses[part.id]} pivot={part.pivot ?? drawing.ground}>
      {shown && <Shapes shapes={part.shapes} part={part.id} drawing={drawing} />}
      {part.parts.map((child) => <PartView key={child.id} part={child} drawing={drawing} inShown={shown} />)}
    </Posed>
  );
};

/** A library item drawn in chalk: an `<svg>` `height` px tall (sized by its view box, overflow visible); place it with `PropFrame`. */
export const PropView: FC<PropViewProps> = ({ asset, height, seed, chalk, colors, poses = {}, side = 1, only }) => {
  const { viewBox, ground, art } = asset;
  const picked = only && new Set(only);
  const drawing: Drawing = { palette: paletteOf(asset.colors, colors), chalk: (chalk * viewBox.height) / height, seed, poses, ground, only: picked };
  const whole = isShown(drawing, '', false);
  const mirror = side < 0 ? `translate(${2 * ground.x} 0) scale(-1 1)` : undefined;
  return (
    <svg viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`} width={(height * viewBox.width) / viewBox.height} height={height} style={{ overflow: 'visible' }}>
      <g transform={mirror}>
        <Posed pose={poses['']} pivot={PropFrame.of(asset).pivot()}>
          {whole && <Shapes shapes={art.shapes} part="" drawing={drawing} />}
          {art.parts.map((part) => <PartView key={part.id} part={part} drawing={drawing} inShown={whole} />)}
        </Posed>
      </g>
    </svg>
  );
};
