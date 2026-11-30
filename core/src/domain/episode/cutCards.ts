import { fixedTexts, type FixedTexts } from '../i18n/fixedTexts.ts';
import type { SeriesLook } from '../series/Series.ts';
import type { Language } from '../values/Language.ts';

/** A still card of a part cut: `Parte N` before it, a call (or the end of the episode) after it. */
export type CardJson = { kind: 'part' | 'call' | 'end'; text: string; seconds: number };
/** What makes a video a part cut: its two cards, drawn in the series look, in the lead-in and the tail of its clock. */
export type CutJson = { intro: CardJson; outro: CardJson; look: SeriesLook };

export const CUT_SECONDS = { intro: 1.2, outro: 3 } as const;

type Outro = Exclude<CardJson['kind'], 'part'>;
const OUTRO_TEXTS: Readonly<Record<Outro, keyof FixedTexts>> = { call: 'nextCall', end: 'endCall' };

type CardsInput = Readonly<{ number: number; last: boolean; closing: boolean; language: Language }>;

/** The cards of part `number`: the last part of an episode with a closing points to the full episode, every other asks for comments. */
export function cutCards(input: CardsInput): Readonly<{ intro: CardJson; outro: CardJson }> {
  const texts = fixedTexts(input.language);
  const outro: Outro = input.last && input.closing ? 'end' : 'call';
  return {
    intro: { kind: 'part', text: texts.part.replace('{n}', String(input.number)), seconds: CUT_SECONDS.intro },
    outro: { kind: outro, text: texts[OUTRO_TEXTS[outro]], seconds: CUT_SECONDS.outro },
  };
}
