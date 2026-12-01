import { Font } from '../layout/Font.ts';
import type { StoryScreen } from '../script/StoryScreens.ts';
import type { Measures } from './screenItems.ts';

/** A way to draw the screen: the content and the measures to draw it with. */
export type Attempt = Readonly<{ screen: StoryScreen; measures: Measures }>;

const SMALLER = 0.8;
// A large phone: its letters this much bigger, its padding and gaps a little more.
const LARGER = { type: 1.5, room: 1.3 } as const;
// A photo or the off glass is as tall as the tile: short of room it shrinks to these shares of it.
const TILE_SHARES = [0.75, 0.5] as const;


const scaledFont = (font: Font, share: number): Font => Font.of({ family: font.family(), size: font.baseSize() * share, lineHeight: font.lineHeight(), maximumLines: font.maximumLines() });

const enlarged = (measures: Measures): Measures => ({
  ...measures, padding: measures.padding * LARGER.room, gap: measures.gap * LARGER.room,
  small: scaledFont(measures.small, LARGER.type), body: scaledFont(measures.body, LARGER.type), headline: scaledFont(measures.headline, LARGER.type),
});

/** The measures a screen draws with: a large phone's are bigger; any other screen's as given. */
export const measuresFor = (screen: StoryScreen, measures: Measures): Measures => (screen.kind === 'phone' && screen.large ? enlarged(measures) : measures);

const shrunk = (measures: Measures): Measures => ({
  ...measures, small: scaledFont(measures.small, SMALLER), body: scaledFont(measures.body, SMALLER), headline: scaledFont(measures.headline, SMALLER),
});

const tiled = (screen: StoryScreen): boolean => screen.kind === 'phone' && (screen.photo !== undefined || screen.status?.dark === true);

/**
 * The ways to draw a screen in less room, in order: as it is, with smaller text, a phone without its video tile, then a
 * phone without its oldest bubbles one at a time; a photo or the off glass, shorter.
 */
export function shrinkingSteps(screen: StoryScreen, measures: Measures): readonly Attempt[] {
  const small = shrunk(measures);
  const steps = [{ screen, measures }, { screen, measures: small }];
  if (tiled(screen)) return [...steps, ...TILE_SHARES.map((share) => ({ screen, measures: { ...small, tile: measures.tile * share } }))];
  if (screen.kind !== 'phone') return steps;
  const { video, ...bare } = screen;
  const bubbles = screen.bubbles ?? [];
  const noVideo = video ? [{ screen: bare, measures: small }] : [];
  return [...steps, ...noVideo, ...bubbles.map((_bubble, index) => ({ screen: { ...bare, bubbles: bubbles.slice(index + 1) }, measures: small }))];
}
