import type { FC } from 'react';
import type { MouthOutline, MouthParts } from '../../../domain/character/MouthLayout.ts';
import type { FaceSpot } from '../animals/animalLook.ts';
import { mouthPath } from '../mouthPaths.ts';
import { shade, useSvgId } from '../svg.ts';

/** `beak` is its fill, `line` its outline, `inside` the open gape. */
export type BeakColors = Readonly<{ beak: string; line: string; inside: string }>;

// Face units (head radius 100), drawn a little larger than the face unit, as the animal mouths are. The upper beak hangs
// `upper` above the mouth line and stays put; the lower one drops as the viseme opens, `lower` deep.
const BEAK = { drop: 46, scale: 1.5, upper: 15, half: 15, least: 8, widest: 14, lower: 13, hook: 3, line: 2.2 } as const;
const TONGUE = '#e2707d';

// How the mouth opens, in face units from the mouth line: the gape's top and bottom, its half width and the bend of a
// closed mouth (a smile curves the beak's seam).
type Gape = Readonly<{ top: number; bottom: number; half: number; bend: number }>;
const shut = (width: number, bend = 0): Gape => ({ top: 0, bottom: 0, half: width / 2, bend });
const box = ({ width, height, center }: Readonly<{ width: number; height: number; center: number }>): Gape =>
  ({ top: center - height / 2, bottom: center + height / 2, half: width / 2, bend: 0 });

const GAPES: Readonly<{ [Kind in MouthOutline['kind']]: (outline: Extract<MouthOutline, { kind: Kind }>) => Gape }> = {
  pressed: ({ width }) => shut(width),
  line: ({ width, bend }) => shut(width, bend),
  wave: ({ width }) => shut(width),
  cubic: ({ width, upper, lower }) => ({ top: upper * 0.75, bottom: lower * 0.75, half: width / 2, bend: 0 }),
  oval: box,
  rounded: box,
};

const gapeOf = (outline: MouthOutline): Gape => (GAPES[outline.kind] as (outline: MouthOutline) => Gape)(outline);

type Units = Readonly<{ at: (x: number, y: number) => string; px: (units: number) => number }>;

// The upper beak: a wide base under the eyes narrowing to the mouth corners, its edge hooked a little over the gape.
function upperPath({ half, bend }: Gape, { at }: Units): string {
  const [base, top, edge] = [Math.max(BEAK.half, half), -BEAK.upper, bend + BEAK.hook];
  return `M${at(-base, top)} Q${at(0, top - 4)} ${at(base, top)} C${at(base, top * 0.4)} ${at(half + 1, -2)} ${at(half, 0)}`
    + ` Q${at(0, edge)} ${at(-half, 0)} C${at(-half - 1, -2)} ${at(-base, top * 0.4)} ${at(-base, top)} Z`;
}

// The lower beak, `drop` below the mouth line: a rounded point under the gape, its top edge meeting the upper's.
function lowerPath({ half, bend }: Gape, drop: number, { at }: Units): string {
  const [bottom, edge] = [drop + BEAK.lower, drop + (drop > 0 ? 0 : bend + BEAK.hook)];
  return `M${at(half, drop)} C${at(half, drop + BEAK.lower * 0.5)} ${at(half * 0.5, bottom)} ${at(0, bottom)}`
    + ` C${at(-half * 0.5, bottom)} ${at(-half, drop + BEAK.lower * 0.5)} ${at(-half, drop)} Q${at(0, edge)} ${at(half, drop)} Z`;
}

type Ellipse = Readonly<{ cx: number; cy: number; rx: number; ry: number }>;

/** The open gape between the two halves, its tongue clipped to it. */
const Gape: FC<Readonly<{ path: string; tongue?: Ellipse; inside: string }>> = ({ path, tongue, inside }) => {
  const clip = useSvgId('beak-gape');
  return (
    <g>
      <clipPath id={clip}><path d={path} /></clipPath>
      <path d={path} fill={inside} />
      {tongue && <ellipse clipPath={`url(#${clip})`} {...tongue} fill={TONGUE} />}
    </g>
  );
};

/**
 * A bird's beak seen from the front, speaking with the shared viseme mouth: the upper beak stays and the lower one drops
 * by as much as the viseme opens, the gape (with its tongue) between them as wide as the viseme's mouth, up to the beak's.
 */
export const Beak: FC<Readonly<{ parts: MouthParts; spot: FaceSpot; colors: BeakColors }>> = ({ parts, spot, colors }) => {
  const px = (units: number) => units * spot.scale * BEAK.scale;
  const [x, y] = [spot.x, spot.y + BEAK.drop * spot.scale];
  const at = (dx: number, dy: number) => `${x + px(dx)},${y + px(dy)}`;
  const opened = gapeOf(parts.outline);
  // A wide viseme (I) opens the beak no wider than its base: the gape is narrowed to fit.
  const narrow = Math.min(1, BEAK.widest / Math.max(opened.half, 1));
  const gape = { ...opened, half: Math.min(Math.max(opened.half, BEAK.least), BEAK.widest) };
  const drop = gape.bottom - gape.top;
  const { tongue } = parts;
  const stroke = { stroke: colors.line, strokeWidth: BEAK.line, strokeLinejoin: 'round' as const };
  return (
    <g>
      {drop > 0 && <Gape path={mouthPath(parts.outline, (dx, dy) => at(dx * narrow, dy - gape.top), px)} inside={colors.inside}
        tongue={tongue && { cx: x + px(tongue.cx * narrow), cy: y + px(tongue.cy - gape.top), rx: px(tongue.rx), ry: px(tongue.ry) }} />}
      <path d={lowerPath(gape, drop, { at, px })} fill={shade(colors.beak, -0.12)} {...stroke} />
      <path d={upperPath(gape, { at, px })} fill={colors.beak} {...stroke} />
    </g>
  );
};
