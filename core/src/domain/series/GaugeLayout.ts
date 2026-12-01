import { Box, type Rectangle } from '../layout/Box.ts';
import { Boxes } from '../layout/Boxes.ts';
import { SafeArea } from '../layout/SafeArea.ts';
import { HudLayout, TALLEST_HUD } from '../scenario/HudLayout.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import type { Language } from '../values/Language.ts';
import { cardPlace } from './gaugeCard.ts';
import { CARD_FRAMES, dayText, HORIZONTAL_GAUGES, TAG_KINDS, typed, VERTICAL_GAUGES, type GaugeMeasures, type Typed } from './gaugeMeasures.ts';
import type { GaugeSurroundings } from './gaugeSurroundings.ts';
import type { GaugeState } from './GaugeTrack.ts';

/** A tag: `bar` for a meter (the fill is `value / max` of the track), `emblem` where the series draws its shape, `centred` words (a `tag` gauge). */
export type GaugeTag = Typed & Readonly<{ state: GaugeState; rectangle: Rectangle; emblem?: Rectangle; bar?: Readonly<{ track: Rectangle; fill: Rectangle }>; centred?: boolean }>;
/** `sinceChange`: frames since the day changed (the card scales in from there); `clear`: it keeps above the heads. */
export type DayCard = Typed & Readonly<{ rectangle: Rectangle; sinceChange: number; clear: boolean }>;
/** Everything the gauges draw, in video pixels. `tags` are all of them (the video hides them while the card shows). `boxes()`: what shows at once; `allBoxes()`: the card and the tags (what the faces and objects must stay clear of). */
export type GaugeDrawing = Readonly<{ tags: readonly GaugeTag[]; card?: DayCard; boxes: () => Boxes; allBoxes: () => Boxes }>;
/** `frame` absent (the check): a day change is always just happening. */
export type GaugeOptions = GaugeSurroundings & Readonly<{ language: Language; frame?: number }>;

type Parts = Readonly<{ measures: GaugeMeasures; language: Language }>;
const BAR_GAP = 6;
const DEFAULT_MAX = 100;

const emblemOf = (state: GaugeState, rectangle: Rectangle, size: number): Rectangle | undefined =>
  (state.definition.emblem ? { x: rectangle.x + (rectangle.height - size) / 2, y: rectangle.y + (rectangle.height - size) / 2, width: size, height: size } : undefined);

function barOf(state: GaugeState, track: Rectangle): NonNullable<GaugeTag['bar']> {
  const share = Math.max(0, Math.min(1, state.value / (state.definition.max ?? DEFAULT_MAX)));
  return { track, fill: { ...track, width: track.width * share } };
}

function tagAt(state: GaugeState, rectangle: Rectangle, parts: Parts): GaugeTag {
  const kind = TAG_KINDS[state.definition.kind];
  const { padding, bar: barHeight } = parts.measures.tag;
  const font = kind.font(parts.measures.tag);
  const emblem = emblemOf(state, rectangle, rectangle.height - 2 * padding);
  const left = rectangle.x + padding + (emblem ? emblem.width + padding : 0);
  const width = rectangle.x + rectangle.width - padding - left;
  const top = rectangle.y + (rectangle.height - font.maximumHeight() - (kind.bar ? BAR_GAP + barHeight : 0)) / 2;
  const text = typed(kind.text(state, parts.language), { x: left, y: top, width }, font);
  const track = { x: left, y: top + font.maximumHeight() + BAR_GAP, width, height: barHeight };
  return { state, rectangle, emblem, ...text, ...(kind.bar ? { bar: barOf(state, track) } : {}), ...(kind.centred ? { centred: true } : {}) };
}

// Top right of the safe area; in 9:16 under the tallest HUD when the scene has one (it is as wide as the area).
function tagsOf(states: readonly GaugeState[], aspect: AspectRatio, options: Parts & GaugeSurroundings): GaugeTag[] {
  const safe = SafeArea.for(aspect);
  const { width, height, gap } = options.measures.tag;
  const hud = HudLayout.for(TALLEST_HUD, aspect).panel;
  const top = aspect.vertical() && options.hud ? hud.y + hud.height + gap : safe.y;
  return states.map((state, index) => tagAt(state, { x: safe.x + safe.width - width, y: top + index * (height + gap), width, height }, options));
}

function cardOf(day: GaugeState, aspect: AspectRatio, options: Parts & GaugeOptions): DayCard {
  const { padding, text: font } = options.measures.card;
  const { rectangle, clear } = cardPlace(aspect, options.measures.card, options);
  const area = { x: rectangle.x + padding, y: rectangle.y + (rectangle.height - font.maximumHeight()) / 2, width: rectangle.width - 2 * padding };
  return { rectangle, clear, ...typed(dayText(day, options.language), area, font), sinceChange: (options.frame ?? day.changedAt) - day.changedAt };
}

const showsCard = (day: GaugeState, frame: number | undefined): boolean => frame === undefined || (frame >= day.changedAt && frame - day.changedAt < CARD_FRAMES);
/** What a gauge tag's box is called in the `check` (`medidor (<label>)`): what tells a tag from the day card. */
export const GAUGE_TAG_LABEL = 'medidor';
const tagBoxes = (tags: readonly GaugeTag[]): Box[] => tags.map((tag) => Box.fitted(`${GAUGE_TAG_LABEL} (${tag.state.definition.label})`, tag.rectangle, { fits: tag.fit.fits }));
const cardBox = (card: DayCard): Box =>
  Box.fitted(card.clear ? 'cartão do dia' : 'cartão do dia (sem espaço acima das cabeças)', card.rectangle, { fits: card.fit.fits && card.clear });

/** The gauge tags stacked at the top right of the safe area and, just after a day change, the day card (aside from the HUD and above the heads, shrunk to ~170 px when it must). */
export class GaugeLayout {
  static for(states: readonly GaugeState[], aspect: AspectRatio, options: GaugeOptions): GaugeDrawing {
    const parts = { ...options, measures: aspect.vertical() ? VERTICAL_GAUGES : HORIZONTAL_GAUGES };
    const day = states.find((state) => TAG_KINDS[state.definition.kind].card);
    const card = day && showsCard(day, options.frame) ? cardOf(day, aspect, parts) : undefined;
    const tags = tagsOf(states, aspect, parts);
    const shown = card ? [cardBox(card)] : tagBoxes(tags);
    return { tags, card, boxes: () => Boxes.of(shown), allBoxes: () => Boxes.of([...(card ? [cardBox(card)] : []), ...tagBoxes(tags)]) };
  }
}
