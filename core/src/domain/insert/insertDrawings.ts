import type { Rectangle } from '../layout/Box.ts';
import type { InsertDrawing } from '../script/Insert.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';

/** A drawing's view box size (its proportions); `undefined`: not in the library (drawn as a square place). */
export type DrawingSizes = (id: string) => Readonly<{ width: number; height: number }> | undefined;
/** A drawing where the insert draws it, in video pixels. */
export type PlacedDrawing = Readonly<{ drawing: InsertDrawing; rectangle: Rectangle }>;

type Cell = Readonly<{ x: number; y: number; width: number; height: number }>;

// A drawing fills this much of its cell by default, so neighbours never touch.
const FILL = 0.82;
const SQUARE = { width: 1, height: 1 };

// 16:9 sets them side by side; 9:16 stacks one or two, and makes a 2×2 grid of three or four.
function gridOf(count: number, aspect: AspectRatio): Readonly<{ columns: number; rows: number }> {
  if (!aspect.vertical()) return { columns: count, rows: 1 };
  return count <= 2 ? { columns: 1, rows: count } : { columns: 2, rows: 2 };
}

function cellsOf(count: number, room: Rectangle, aspect: AspectRatio): Cell[] {
  const { columns, rows } = gridOf(count, aspect);
  const [width, height] = [room.width / columns, room.height / rows];
  return Array.from({ length: count }, (_unused, index) => ({ x: room.x + (index % columns) * width, y: room.y + Math.floor(index / columns) * height, width, height }));
}

// As big as fits the cell (by its proportions), times its own scale; never bigger than the whole room.
function sizeOf(proportions: Readonly<{ width: number; height: number }>, cell: Cell, where: Readonly<{ room: Rectangle; scale: number }>): Readonly<{ width: number; height: number }> {
  const { room, scale } = where;
  const fitted = Math.min((cell.width * FILL) / proportions.width, (cell.height * FILL) / proportions.height) * scale;
  const capped = Math.min(fitted, room.width / proportions.width, room.height / proportions.height);
  return { width: proportions.width * capped, height: proportions.height * capped };
}

const clamp = (value: number, [low, high]: readonly [number, number]): number => Math.max(low, Math.min(high, value));

// Its centre at its own place (shares of the room) or its cell's, pushed back inside the room.
function placed(drawing: InsertDrawing, cell: Cell, where: Readonly<{ room: Rectangle; size: Readonly<{ width: number; height: number }> }>): Rectangle {
  const { room, size } = where;
  const centreX = drawing.x === undefined ? cell.x + cell.width / 2 : room.x + drawing.x * room.width;
  const centreY = drawing.y === undefined ? cell.y + cell.height / 2 : room.y + drawing.y * room.height;
  const x = clamp(centreX - size.width / 2, [room.x, room.x + room.width - size.width]);
  const y = clamp(centreY - size.height / 2, [room.y, room.y + room.height - size.height]);
  return { x, y, ...size };
}

/** Up to four drawings inside `room`: in a row (16:9) or a column or grid (9:16), each kept whole inside the room. */
export function placeDrawings(drawings: readonly InsertDrawing[], room: Rectangle, where: Readonly<{ aspect: AspectRatio; sizes: DrawingSizes }>): PlacedDrawing[] {
  const cells = cellsOf(drawings.length, room, where.aspect);
  return drawings.map((drawing, index) => {
    const size = sizeOf(where.sizes(drawing.id) ?? SQUARE, cells[index]!, { room, scale: drawing.scale ?? 1 });
    return { drawing, rectangle: placed(drawing, cells[index]!, { room, size }) };
  });
}
