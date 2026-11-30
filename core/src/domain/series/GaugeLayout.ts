import { Box, type Rectangle } from '../layout/Box.ts';
import { Boxes } from '../layout/Boxes.ts';
import type { Font } from '../layout/Font.ts';
import { SafeArea } from '../layout/SafeArea.ts';
import { TextFit, type Fit } from '../layout/TextFit.ts';
import { HudLayout, TALLEST_HUD } from '../scenario/HudLayout.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import type { Language } from '../values/Language.ts';
import type { GaugeState } from './GaugeTrack.ts';
import { CARD_FRAMES, CARD_GAP, dayText, HORIZONTAL_GAUGES, tagText, VERTICAL_GAUGES, type GaugeMeasures } from './gaugeMeasures.ts';

type Typed = Readonly<{ text: string; textArea: Rectangle; font: Font; fit: Fit }>;
/** A tag: `bar` for a meter (the fill is `value / max` of the track), `emblem` where the series draws its shape. */
export type GaugeTag = Typed & Readonly<{ state: GaugeState; rectangle: Rectangle; emblem?: Rectangle; bar?: Readonly<{ track: Rectangle; fill: Rectangle }> }>;
/** `sinceChange`: frames since the day changed (the card scales in from there). */
export type DayCard = Typed & Readonly<{ rectangle: Rectangle; sinceChange: number }>;
/** Everything the gauges draw, in video pixels; `boxes()` is what the `check` sees. While the day card shows, the tags give way to it. */
export type GaugeDrawing = Readonly<{ tags: readonly GaugeTag[]; card?: DayCard; boxes: () => Boxes }>;

const BAR_GAP = 6;
const DEFAULT_MAX = 100;
const typed = (text: string, textArea: Omit<Rectangle, 'height'>, font: Font): Typed =>
  ({ text, font, fit: TextFit.measure(text, font, textArea.width), textArea: { ...textArea, height: font.maximumHeight() } });

type Parts = Readonly<{ measures: GaugeMeasures; language: Language }>;

const emblemOf = (state: GaugeState, rectangle: Rectangle, size: number): Rectangle | undefined =>
  (state.definition.emblem ? { x: rectangle.x + (rectangle.height - size) / 2, y: rectangle.y + (rectangle.height - size) / 2, width: size, height: size } : undefined);

function barOf(state: GaugeState, track: Rectangle): NonNullable<GaugeTag['bar']> {
  const share = Math.max(0, Math.min(1, state.value / (state.definition.max ?? DEFAULT_MAX)));
  return { track, fill: { ...track, width: track.width * share } };
}

function tagAt(state: GaugeState, rectangle: Rectangle, parts: Parts): GaugeTag {
  const { padding, text: textFont, label, bar: barHeight } = parts.measures.tag;
  const meter = state.definition.kind === 'meter';
  const emblem = emblemOf(state, rectangle, rectangle.height - 2 * padding);
  const left = rectangle.x + padding + (emblem ? emblem.width + padding : 0);
  const width = rectangle.x + rectangle.width - padding - left;
  const font = meter ? label : textFont;
  const high = font.maximumHeight() + (meter ? BAR_GAP + barHeight : 0);
  const top = rectangle.y + (rectangle.height - high) / 2;
  const text = typed(tagText(state, parts.language), { x: left, y: top, width }, font);
  const track = { x: left, y: top + font.maximumHeight() + BAR_GAP, width, height: barHeight };
  return { state, rectangle, emblem, ...text, ...(meter ? { bar: barOf(state, track) } : {}) };
}

// Top right of the safe area; in 9:16 under the tallest HUD (which is as wide as the area), so no scene's HUD is touched.
function tagsOf(states: readonly GaugeState[], aspect: AspectRatio, parts: Parts): GaugeTag[] {
  const safe = SafeArea.for(aspect);
  const { width, height, gap } = parts.measures.tag;
  const hud = HudLayout.for(TALLEST_HUD, aspect).panel;
  const top = aspect.vertical() ? hud.y + hud.height + gap : safe.y;
  return states.map((state, index) => tagAt(state, { x: safe.x + safe.width - width, y: top + index * (height + gap), width, height }, parts));
}

function cardOf(day: GaugeState, aspect: AspectRatio, parts: Parts & Readonly<{ frame?: number }>): DayCard {
  const { width, height, padding, text: font } = parts.measures.card;
  const hud = HudLayout.for(TALLEST_HUD, aspect).panel;
  const safe = SafeArea.for(aspect);
  const rectangle = { x: (aspect.width() - width) / 2, y: aspect.vertical() ? hud.y + hud.height + CARD_GAP : safe.y, width, height };
  const area = { x: rectangle.x + padding, y: rectangle.y + (height - font.maximumHeight()) / 2, width: width - 2 * padding };
  return { rectangle, ...typed(dayText(day.value, parts.language), area, font), sinceChange: (parts.frame ?? day.changedAt) - day.changedAt };
}

// Without a frame (the check) a day change is always just happening.
const showsCard = (day: GaugeState, frame: number | undefined): boolean => frame === undefined || (frame >= day.changedAt && frame - day.changedAt < CARD_FRAMES);

function boxesOf(tags: readonly GaugeTag[], card: DayCard | undefined): Boxes {
  const boxes = tags.map((tag) => Box.fitted(`medidor (${tag.state.definition.label})`, tag.rectangle, { fits: tag.fit.fits }));
  return Boxes.of(card ? [Box.fitted('cartão do dia', card.rectangle, { fits: card.fit.fits })] : boxes);
}

/** The gauge tags stacked at the top right of the safe area and, just after a day change, the day card in the upper third (at the top of the safe area in 16:9, where it clears three heads; under the HUD in 9:16). */
export class GaugeLayout {
  static for(states: readonly GaugeState[], aspect: AspectRatio, ...when: readonly [language: Language, frame?: number]): GaugeDrawing {
    const [language, frame] = when;
    const measures = aspect.vertical() ? VERTICAL_GAUGES : HORIZONTAL_GAUGES;
    const day = states.find((state) => state.definition.kind === 'day');
    const card = day && showsCard(day, frame) ? cardOf(day, aspect, { measures, language, frame }) : undefined;
    const tags = card ? [] : tagsOf(states, aspect, { measures, language });
    return { tags, card, boxes: () => boxesOf(tags, card) };
  }
}
