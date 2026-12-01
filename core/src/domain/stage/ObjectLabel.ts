import type { Rectangle } from '../layout/Box.ts';
import { Font } from '../layout/Font.ts';
import { TextFit } from '../layout/TextFit.ts';

/** A share of a box: `x`, `y`, `width`, `height` from 0 to 1 of it. */
export type Share = Readonly<{ x: number; y: number; width: number; height: number }>;
/** Short text drawn on an object (a number on a stake, a year on a sack): in `area` of its box (default the middle band). */
export type ObjectLabel = Readonly<{ text: string; area?: Share; color?: string; card?: true }>;
/** A name badge on a character's chest. */
export type Badge = Readonly<{ text: string; color?: string }>;
/** Where and how big the text goes (in the units of the box it was laid out in). */
export type LabelLayout = Readonly<{ area: Rectangle; lines: readonly string[]; size: number }>;

export const LONGEST_LABEL = 40;
const MIDDLE_BAND: Share = { x: 0.15, y: 0.35, width: 0.7, height: 0.3 };
const LINE_HEIGHT = 1.15;
const MAXIMUM_LINES = 2;
/** The badge card on a standing rig (its units: the standard stance, head 256 tall, feet at 200, 590): on the chest. */
export const BADGE_CARD: Rectangle = { x: 112, y: 318, width: 176, height: 76 };
const BADGE_PADDING = 10;

const areaOf = (box: Rectangle, share: Share): Rectangle =>
  ({ x: box.x + share.x * box.width, y: box.y + share.y * box.height, width: share.width * box.width, height: share.height * box.height });

// Facing left, the drawing mirrors around its ground point: the area goes with it, the text stays readable.
const mirrored = (area: Rectangle, ground: number): Rectangle => ({ ...area, x: 2 * ground - (area.x + area.width) });

// Each smaller start the two-line fit tries, as a share of the size two lines fill (TextFit itself goes down to 60 % of it).
const SMALLER_STARTS = [1, 0.6, 0.36] as const;

const fitAt = (text: string, area: Rectangle, size: number) =>
  TextFit.measure(text, Font.of({ family: 'text', size, lineHeight: LINE_HEIGHT, maximumLines: MAXIMUM_LINES }), area.width);

/** The text in its area: one line as big as the area allows, else two, shrunk until every word fits (never dropped). */
export function fitted(text: string, area: Rectangle): LabelLayout {
  const one = TextFit.measure(text, Font.of({ family: 'text', size: area.height / LINE_HEIGHT, lineHeight: LINE_HEIGHT, maximumLines: 1 }), area.width);
  if (one.fits) return { area, lines: one.lines, size: one.size };
  const twoLines = area.height / (LINE_HEIGHT * MAXIMUM_LINES);
  const tries = SMALLER_STARTS.map((share) => fitAt(text, area, twoLines * share));
  const two = tries.find((fit) => fit.fits) ?? tries.at(-1)!;
  return { area, lines: two.lines, size: two.size };
}

/** How the object is drawn: facing `side`, mirrored around `ground` (x) when -1 (default: the middle of its box). */
export type Facing = Readonly<{ side: -1 | 1; ground?: number }>;

/** A label laid out on an object whose box is `box`, as the object faces. */
export function labelLayout(label: ObjectLabel, box: Rectangle, facing: Facing): LabelLayout {
  const area = areaOf(box, label.area ?? MIDDLE_BAND);
  return fitted(label.text, facing.side < 0 ? mirrored(area, facing.ground ?? box.x + box.width / 2) : area);
}

/** A badge laid out on its card (rig units). */
export function badgeLayout(badge: Badge): Readonly<{ card: Rectangle; text: LabelLayout }> {
  const inner = { x: BADGE_CARD.x + BADGE_PADDING, y: BADGE_CARD.y + BADGE_PADDING / 2, width: BADGE_CARD.width - 2 * BADGE_PADDING, height: BADGE_CARD.height - BADGE_PADDING };
  return { card: BADGE_CARD, text: fitted(badge.text, inner) };
}
