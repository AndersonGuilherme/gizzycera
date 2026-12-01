// What a voice direction leaves to the line. Under a direction, the line's expression, pose, emphasis and hesitation
// hints are all dropped (the direction is the delivery); only the rising question of a line ending in "?" may follow
// it, and only when the direction says nothing about the intonation itself.
import type { Language } from '../values/Language.ts';

type Code = ReturnType<Language['code']>;
/** The punctuation hints of a line, by the name of their words (`question`, `exclamation`, `hesitation`). */
export type PunctuationHint = 'question' | 'exclamation' | 'hesitation';
/** A side of how a line is said that a direction may speak to. */
type Axis = 'intonation';

// The hints a direction keeps, each with the side of the delivery it sets (the others are dropped).
const HINT_AXES: Readonly<Partial<Record<PunctuationHint, Axis>>> = { question: 'intonation' };

// The words by which a direction speaks to a side, by language.
const AXIS_WORDS: Readonly<Record<Code, Readonly<Record<Axis, RegExp>>>> = {
  'pt-BR': { intonation: /pergunt|\btom\b|entona|subind|descend/iu },
  en: { intonation: /question|asking|rising|falling|intonation|\btone\b/iu },
};

/** A punctuation hint of the line: where it comes from and its words. */
export type Hint = Readonly<{ source: PunctuationHint; text: string }>;

/** The hints that may follow a direction: those it keeps whose side the direction does not speak to. */
export function hintsBeside(hints: readonly Hint[], direction: string, language: Language): Hint[] {
  const words = AXIS_WORDS[language.code()];
  return hints.filter((hint) => {
    const axis = HINT_AXES[hint.source];
    return axis !== undefined && !words[axis].test(direction);
  });
}
