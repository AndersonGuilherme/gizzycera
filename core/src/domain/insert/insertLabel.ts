import type { Rectangle } from '../layout/Box.ts';
import { Font } from '../layout/Font.ts';
import { characterUnits, TextFit, type Fit } from '../layout/TextFit.ts';
import type { InsertLabel, LabelCorner } from '../script/Insert.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';

/** The label as drawn: its plate, the area of its words, the size `TextFit` chose. */
export type LabelDrawing = Readonly<{ text: string; rectangle: Rectangle; textArea: Rectangle; fit: Fit; font: Font }>;

type Measures = Readonly<{ font: Font; padding: number; widthShare: number; gap: number }>;

// One line of heavy text on a plate; it takes at most half the 16:9 room, the whole 9:16 one.
const HORIZONTAL: Measures = { font: Font.of({ family: 'text', size: 44, lineHeight: 1.2, maximumLines: 1 }), padding: 18, widthShare: 0.5, gap: 16 };
const VERTICAL: Measures = { font: Font.of({ family: 'text', size: 48, lineHeight: 1.2, maximumLines: 1 }), padding: 20, widthShare: 1, gap: 16 };
// Nunito 900 measures about 0.5 em a letter in mixed case: 0.56 keeps a margin, so the plate never clips a letter.
const LETTER_EM = 0.56;
const DEFAULT_CORNER: LabelCorner = 'top-left';

const bottomOf = (rectangle: Rectangle): number => rectangle.y + rectangle.height;
const crosses = (one: Rectangle, other: Rectangle): boolean =>
  one.x < other.x + other.width && other.x < one.x + one.width && one.y < bottomOf(other) && other.y < bottomOf(one);

/** The measures of the label in an aspect (the drawings keep `gap` away from it). */
export const labelMeasures = (aspect: AspectRatio): Measures => (aspect.vertical() ? VERTICAL : HORIZONTAL);

// A top label goes down past what it would cover (a gauge tag), a bottom one up: the keep-outs are taken in order.
function clearOf(plate: Rectangle, keepOut: readonly Rectangle[], way: Readonly<{ top: boolean; gap: number }>): Rectangle {
  const { top, gap } = way;
  const ordered = [...keepOut].sort((one, other) => (top ? one.y - other.y : bottomOf(other) - bottomOf(one)));
  return ordered.reduce((placed, rectangle) => {
    if (!crosses(placed, rectangle)) return placed;
    return { ...placed, y: top ? bottomOf(rectangle) + gap : rectangle.y - gap - placed.height };
  }, plate);
}

function plateOf(corner: LabelCorner, size: Readonly<{ width: number; height: number }>, area: Rectangle): Rectangle {
  const left = corner.endsWith('left') ? area.x : area.x + area.width - size.width;
  const top = corner.startsWith('top') ? area.y : bottomOf(area) - size.height;
  return { x: left, y: top, ...size };
}

/** The label plate in its corner of `area` (top left by default), clear of `keepOut`, its words fitted on one line. */
export function labelLayout(label: InsertLabel, aspect: AspectRatio, where: Readonly<{ area: Rectangle; keepOut: readonly Rectangle[] }>): LabelDrawing {
  const { font, padding, widthShare, gap } = labelMeasures(aspect);
  const room = where.area.width * widthShare - 2 * padding;
  const fit = TextFit.measure(label.text, font, room);
  const words = Math.min(room, characterUnits(label.text, font.family()) * fit.size * LETTER_EM);
  const size = { width: words + 2 * padding, height: font.maximumHeight() + 2 * padding };
  const corner = label.corner ?? DEFAULT_CORNER;
  const plate = clearOf(plateOf(corner, size, where.area), where.keepOut, { top: corner.startsWith('top'), gap });
  const textArea = { x: plate.x + padding, y: plate.y + padding, width: words, height: font.maximumHeight() };
  return { text: label.text, rectangle: plate, textArea, fit, font };
}
