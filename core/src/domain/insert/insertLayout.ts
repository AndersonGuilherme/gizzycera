import { Box, type Rectangle } from '../layout/Box.ts';
import { Boxes } from '../layout/Boxes.ts';
import { SafeArea } from '../layout/SafeArea.ts';
import type { InsertJson } from '../script/Insert.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { placeDrawings, type DrawingSizes, type PlacedDrawing } from './insertDrawings.ts';
import { labelLayout, labelMeasures, type LabelDrawing } from './insertLabel.ts';
import { documentLayout, type DocumentDrawing } from './documentLayout.ts';

export type { DrawingSizes, PlacedDrawing, LabelDrawing, DocumentDrawing };

/** `sizes`: each drawing's proportions; `keepOut`: what the label and the drawings stay clear of (the gauge tags, the lesson frame). */
export type InsertOptions = Readonly<{ sizes: DrawingSizes; keepOut?: readonly Rectangle[] }>;

/** Everything an insert draws over its paper, in video pixels (the drawings over the document); `boxes()` is what the `check` sees. */
export type InsertDrawingPlan = Readonly<{ area: Rectangle; room: Rectangle; drawings: readonly PlacedDrawing[]; label?: LabelDrawing; document?: DocumentDrawing; boxes: () => Boxes }>;

// The caption starts at y 898 (16:9) and 1330 (9:16), as the screens measure it: the insert keeps a little above it.
const CAPTION_TOP = { horizontal: 880, vertical: 1300 } as const;
const NONE: readonly Rectangle[] = [];

const bottomOf = (rectangle: Rectangle): number => rectangle.y + rectangle.height;

/** The safe area above the caption band: everything the insert draws over its paper stays in it, in each aspect. */
export function insertArea(aspect: AspectRatio): Rectangle {
  const safe = SafeArea.for(aspect);
  const bottom = Math.min(bottomOf(safe), aspect.vertical() ? CAPTION_TOP.vertical : CAPTION_TOP.horizontal);
  return { x: safe.x, y: safe.y, width: safe.width, height: bottom - safe.y };
}

// The upper keep-outs (a gauge tag) push the drawings' top down; the label takes its band at the top or the bottom.
function roomOf(area: Rectangle, label: LabelDrawing | undefined, where: Readonly<{ keepOut: readonly Rectangle[]; gap: number }>): Rectangle {
  const upper = where.keepOut.filter((rectangle) => rectangle.y + rectangle.height / 2 < area.y + area.height / 2);
  const labelOnTop = label !== undefined && label.rectangle.y < area.y + area.height / 2;
  const tops = [...upper.map(bottomOf), ...(labelOnTop ? [bottomOf(label.rectangle)] : [])].map((bottom) => bottom + where.gap);
  const top = Math.max(area.y, ...tops);
  const bottom = label === undefined || labelOnTop ? bottomOf(area) : label.rectangle.y - where.gap;
  return { x: area.x, y: top, width: area.width, height: Math.max(0, bottom - top) };
}

function boxesOf(plan: Pick<InsertDrawingPlan, 'drawings' | 'label' | 'document'>): Boxes {
  const { drawings, label, document } = plan;
  const shown = drawings.map(({ drawing, rectangle }) => Box.of(`desenho ${drawing.id} do insert`, rectangle));
  const pages = document?.boxes() ?? Boxes.empty();
  return Boxes.of([...shown, ...(label ? [Box.fitted('rótulo do insert', label.rectangle, { fits: label.fit.fits })] : [])]).plus(pages);
}

/** Where a full-frame insert draws its label, its document and its drawings: inside the safe area, above the caption, clear of the keep-outs. */
export class InsertLayout {
  static for(insert: InsertJson, aspect: AspectRatio, options: InsertOptions): InsertDrawingPlan {
    const area = insertArea(aspect);
    const keepOut = options.keepOut ?? NONE;
    const label = insert.label && labelLayout(insert.label, aspect, { area, keepOut });
    const room = roomOf(area, label, { keepOut, gap: labelMeasures(aspect).gap });
    const drawings = placeDrawings(insert.drawings ?? [], room, { aspect, sizes: options.sizes });
    const document = insert.document && documentLayout(insert.document, room, aspect);
    return { area, room, drawings, label, document, boxes: () => boxesOf({ drawings, label, document }) };
  }
}
