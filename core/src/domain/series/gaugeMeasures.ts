import { fixedTexts } from '../i18n/fixedTexts.ts';
import type { Rectangle } from '../layout/Box.ts';
import { Font } from '../layout/Font.ts';
import { TextFit, type Fit } from '../layout/TextFit.ts';
import type { Language } from '../values/Language.ts';
import type { GaugeState } from './GaugeTrack.ts';
import type { GaugeKind } from './Series.ts';

/** A gauge tag and the day card of one aspect, in video pixels. */
export type GaugeMeasures = Readonly<{
  tag: Readonly<{ width: number; height: number; padding: number; gap: number; bar: number; text: Font; label: Font }>;
  card: Readonly<{ width: number; height: number; padding: number; text: Font }>;
}>;

const display = (size: number): Font => Font.of({ family: 'display', size, lineHeight: 1.25, maximumLines: 1 });

export const HORIZONTAL_GAUGES: GaugeMeasures = {
  tag: { width: 300, height: 64, padding: 10, gap: 12, bar: 10, text: display(28), label: display(22) },
  card: { width: 640, height: 200, padding: 20, text: display(120) },
};
export const VERTICAL_GAUGES: GaugeMeasures = {
  tag: { width: 340, height: 72, padding: 10, gap: 12, bar: 12, text: display(32), label: display(24) },
  card: { width: 760, height: 220, padding: 20, text: display(130) },
};
/** The day card shows for 2 s (60 frames) from the change. */
export const CARD_FRAMES = 60;
/** The gap between the card and the HUD it keeps clear of. */
export const CARD_GAP = 16;

/** `DIA n` / `DAY n`. */
export const dayText = (state: GaugeState, language: Language): string => fixedTexts(language).day.replace('{n}', String(state.value));

type TagMeasures = GaugeMeasures['tag'];
/** How each kind of gauge draws its tag: the words, the font, whether it has a bar, whether a change announces it with the card, and whether the words are centred. */
type TagKind = Readonly<{ text: (state: GaugeState, language: Language) => string; font: (tag: TagMeasures) => Font; bar: boolean; card: boolean; centred?: boolean }>;
export const TAG_KINDS: Readonly<Record<GaugeKind, TagKind>> = {
  counter: { text: ({ definition, value }) => `${definition.label} ${value}`, font: (tag) => tag.text, bar: false, card: false },
  meter: { text: ({ definition }) => definition.label, font: (tag) => tag.label, bar: true, card: false },
  day: { text: dayText, font: (tag) => tag.text, bar: false, card: true },
  tag: { text: ({ definition }) => definition.label, font: (tag) => tag.text, bar: false, card: false, centred: true },
};

/** A text with its area, the lines `TextFit` chose and the font. */
export type Typed = Readonly<{ text: string; textArea: Rectangle; font: Font; fit: Fit }>;
export const typed = (text: string, textArea: Omit<Rectangle, 'height'>, font: Font): Typed =>
  ({ text, font, fit: TextFit.measure(text, font, textArea.width), textArea: { ...textArea, height: font.maximumHeight() } });
