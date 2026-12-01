import type { Rectangle } from '../layout/Box.ts';
import { Font } from '../layout/Font.ts';
import type { PhoneStatus } from '../script/StoryScreens.ts';
import { shapeItem, textItem, type ItemsAt, type Measures, type ScreenItem } from './screenItems.ts';

// The status row reads at the body's letter size (the battery % is a story beat); the icons scale with the row.
const LINE_HEIGHT = 1.2;
const SIGNAL = { width: 1.1, height: 0.75 } as const;
const BATTERY = { width: 1.1, height: 0.55, border: 0.08 } as const;
// "100%" is about 2.4 em wide at the text family's 0.58 em per character: 3.2 em leaves room for the padding.
const PERCENT_EMS = 3.2;
/** The off screen's glass is this many video-tile heights tall: a phone's proportions, with no content to size it. */
const DARK_TILES = 1.5;

const fontOf = (measures: Measures): Font => Font.of({ family: 'text', size: measures.body.baseSize(), lineHeight: LINE_HEIGHT, maximumLines: 1 });

type Row = Readonly<{ y: number; height: number; left: number; right: number; pad: number }>;

const signalOf = (status: PhoneStatus, row: Row): ScreenItem => {
  const height = row.height * SIGNAL.height;
  const role = status.signal === false ? 'status-no-signal' : 'status-signal';
  return shapeItem(role, { x: row.left + row.pad, y: row.y + (row.height - height) / 2, width: row.height * SIGNAL.width, height });
};

function batteryOf(battery: number, row: Row, font: Font): ScreenItem[] {
  const body: Rectangle = { x: row.right - row.pad - row.height * BATTERY.width, y: row.y + (row.height * (1 - BATTERY.height)) / 2, width: row.height * BATTERY.width, height: row.height * BATTERY.height };
  const border = Math.max(2, row.height * BATTERY.border);
  const fill = { x: body.x + border, y: body.y + border, width: ((body.width - 2 * border) * battery) / 100, height: body.height - 2 * border };
  const textWidth = font.baseSize() * PERCENT_EMS;
  const text = textItem('status-battery-text', `${battery}%`, { x: body.x - row.pad - textWidth, y: row.y, width: textWidth, font, padding: row.pad / 2 });
  return [text, shapeItem('status-battery', body), shapeItem('status-battery-fill', fill)];
}

/** The status row at the top of the glass: the signal bars (crossed out without service) on the left, the battery % and its gauge on the right. */
export const statusRow = (status: PhoneStatus, measures: Measures, width: number): ItemsAt => (y) => {
  const font = fontOf(measures);
  const pad = measures.padding / 2;
  const row = { y, height: Math.ceil(font.baseSize() * LINE_HEIGHT) + pad, left: measures.inset, right: measures.inset + width, pad };
  return [signalOf(status, row), ...(status.battery === undefined ? [] : batteryOf(status.battery, row, font))];
};

/** The off screen: the black glass alone, tall as a phone (the views draw it dark, with no light of its own). */
export const darkGlass = (measures: Measures, width: number): ItemsAt => (y) => [shapeItem('dark', { x: measures.inset, y, width, height: measures.tile * DARK_TILES })];
