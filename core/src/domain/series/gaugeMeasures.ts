import { Font } from '../layout/Font.ts';
import { fixedTexts } from '../i18n/fixedTexts.ts';
import type { Language } from '../values/Language.ts';
import type { GaugeState } from './GaugeTrack.ts';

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
/** The gap between the card and the HUD it sits under. */
export const CARD_GAP = 16;

/** `DIA n` / `DAY n`. */
export const dayText = (value: number, language: Language): string => fixedTexts(language).day.replace('{n}', String(value));

/** What a tag says: the label and the value (a meter says only the label: its bar tells the value). */
export function tagText(state: GaugeState, language: Language): string {
  const { definition, value } = state;
  if (definition.kind === 'day') return dayText(value, language);
  return definition.kind === 'meter' ? definition.label : `${definition.label} ${value}`;
}
