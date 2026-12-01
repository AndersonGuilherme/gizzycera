import type { PhoneScreen } from '../script/StoryScreens.ts';
import { photoFrame, sheetGrid } from './phoneSheetItems.ts';
import { darkGlass, statusRow } from './phoneStatusItems.ts';
import { bottomOf, lowest, shapeItem, textItem, type ItemsAt as Part, type Measures, type ScreenContent, type ScreenItem } from './screenItems.ts';

type Bubble = NonNullable<PhoneScreen['bubbles']>[number];

// The bubbles take this share of the screen's width; mine sit to the right, theirs to the left.
const BUBBLE_SHARE = 0.8;

const banner = (notification: NonNullable<PhoneScreen['notification']>, measures: Measures, width: number): Part => (y) => {
  const at = { x: measures.inset, width, padding: measures.padding, font: measures.small };
  const app = textItem('banner-app', notification.app, { ...at, y: y + measures.padding / 2 });
  const text = textItem('banner-text', notification.text, { ...at, y: bottomOf(app.rectangle) - measures.padding / 2, font: measures.body });
  return [shapeItem('banner', { x: measures.inset, y, width, height: bottomOf(text.rectangle) - y }), app, text];
};

const tile = (video: NonNullable<PhoneScreen['video']>, measures: Measures, width: number): Part => (y) => {
  const rectangle = { x: measures.inset, y, width, height: measures.tile };
  const probe = textItem('tile-title', video.title, { x: measures.inset, y, width, font: measures.small, padding: measures.padding });
  const title = textItem('tile-title', video.title, { x: measures.inset, y: bottomOf(rectangle) - probe.rectangle.height, width, font: measures.small, padding: measures.padding });
  return [shapeItem('tile', rectangle), title];
};

const bubble = (each: Bubble, measures: Measures, width: number): Part => (y) => {
  const own = Math.round(width * BUBBLE_SHARE);
  const x = each.from === 'me' ? measures.inset + width - own : measures.inset;
  return [textItem(`bubble-${each.from}`, each.text, { x, y, width: own, font: measures.body, padding: measures.padding })];
};

const owner = (name: string, measures: Measures, width: number): Part => (y) => [textItem('owner', name, { x: measures.inset, y, width, font: measures.small, padding: measures.padding / 2 })];

type Parts = (screen: PhoneScreen, measures: Measures, width: number) => Part[];
// What a phone shows, top to bottom (a registry: each part is there only when the screen has it).
const PARTS: readonly Parts[] = [
  (screen, measures, width) => (screen.status ? [statusRow(screen.status, measures, width)] : []),
  (screen, measures, width) => (screen.owner ? [owner(screen.owner, measures, width)] : []),
  (screen, measures, width) => (screen.notification ? [banner(screen.notification, measures, width)] : []),
  (screen, measures, width) => (screen.video ? [tile(screen.video, measures, width)] : []),
  (screen, measures, width) => (screen.photo ? [photoFrame(screen.photo, measures, width)] : []),
  (screen, measures, width) => (screen.sheet ? [sheetGrid(screen.sheet, measures, width)] : []),
  (screen, measures, width) => (screen.bubbles ?? []).map((each) => bubble(each, measures, width)),
];

// A dark (off) screen shows its black glass alone.
const partsOf: Parts = (screen, measures, width) =>
  (screen.status?.dark ? [darkGlass(measures, width)] : PARTS.flatMap((parts) => parts(screen, measures, width)));

/** The phone: the status row, the owner's name, the notification banner, the video tile, the photo, the sheet and the bubbles, stacked inside the device frame; or, off, its black glass. */
export function phoneContent(screen: PhoneScreen, measures: Measures): ScreenContent {
  const width = measures.width - 2 * measures.inset;
  const items = partsOf(screen, measures, width).reduce<ScreenItem[]>((placed, part) => [...placed, ...part(placed.length === 0 ? measures.inset : lowest(placed) + measures.gap)], []);
  return { items, height: Math.max(measures.minimum, lowest(items) + measures.inset), inset: measures.inset };
}
