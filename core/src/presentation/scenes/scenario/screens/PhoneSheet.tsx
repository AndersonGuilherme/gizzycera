import type { FC } from 'react';
import type { ScreenItem } from '../../../../domain/scenario/screenItems.ts';
import { SCREEN_COLORS as COLORS, itemsOf, placedAt, type ScreenProps } from './ScreenParts.tsx';

// The cells hold abstract strokes, never words: a few widths in turn, so the rows look written in.
const STROKES = [0.62, 0.4, 0.74, 0.5, 0.33, 0.68] as const;
const STROKE_HEIGHT = 0.16;

type Cell = Readonly<{ item: ScreenItem; index: number; columns: number }>;

// The k-th cell's stroke: its width from the list, shifted by a row so the columns do not line up.
const Stroke: FC<Cell> = ({ item, index, columns }) => {
  const { rectangle } = item;
  const width = rectangle.width * STROKES[(index + Math.floor(index / columns)) % STROKES.length]!;
  const height = rectangle.height * STROKE_HEIGHT;
  const at = { x: rectangle.x + rectangle.width * 0.12, y: rectangle.y + (rectangle.height - height) / 2, width, height };
  return <div style={{ ...placedAt(at), background: item.role.endsWith('-high') ? COLORS.brand : COLORS.line, borderRadius: height }} />;
};

/** The marks inside the sheet's blank cells: a short stroke each, grey (the highlighted column's in the brand colour). */
export const PhoneSheet: FC<ScreenProps> = ({ drawing }) => {
  const cells = drawing.items.filter((item) => item.role.startsWith('sheet-cell'));
  const columns = itemsOf(drawing, 'sheet-head').length + itemsOf(drawing, 'sheet-head-high').length;
  return <>{cells.map((item, index) => <Stroke key={index} item={item} index={index} columns={columns} />)}</>;
};
