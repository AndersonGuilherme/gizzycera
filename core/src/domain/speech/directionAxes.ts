// What a voice direction speaks to. A line's own hints (its expression, its pose, its punctuation) each set some sides
// of the delivery; when the direction already says something about a side, the direction wins and the hint is dropped,
// so a hint never contradicts it (no "baixinho" under "gritando").
import type { Language } from '../values/Language.ts';

type Code = ReturnType<Language['code']>;
/** A side of how a line is said. */
export type Axis = 'volume' | 'energy' | 'mood' | 'intonation' | 'pace';

// The sides each hint sets, by the expression, the pose or the punctuation that gives it.
const HINT_AXES: Readonly<Record<string, readonly Axis[]>> = {
  'happy': ['mood', 'energy'], 'excited': ['energy', 'mood', 'volume'], 'surprised': ['mood'], 'confused': ['mood'], 'thinking': ['pace', 'energy'],
  'skeptical': ['mood'], 'worried': ['mood'], 'angry': ['mood', 'volume'], 'scared': ['mood', 'volume'], 'scrunch': ['mood', 'energy'],
  'squint-happy': ['mood'], 'hands-on-mouth': ['volume', 'energy'], 'celebrate': ['energy', 'mood', 'volume'], 'hand-on-head': ['mood'],
  'shrug': ['mood'], 'question': ['intonation'], 'exclamation': ['volume', 'energy'], 'hesitation': ['pace'],
};

// The words by which a direction speaks to each side, by language (stems: "desanimad" and "animad" both count).
const AXIS_WORDS: Readonly<Record<Code, Readonly<Record<Axis, RegExp>>>> = {
  'pt-BR': {
    volume: /baix|sussurr|cochich|\balt[oa]\b|grit|berr|forte|força|explos|suave|murmur|volume/iu,
    energy: /anima|empolg|energ|cansad|calm|agitad|determinad|hesit|desist|eufór|vibr|tranquil|apagad/iu,
    mood: /trist|feliz|alegr|carinh|irrit|medo|preocup|insegur|esperan|sincer|raiva|surpres|confus|desconfi|orgulh|aliviad|chatead|desanim|aflit/iu,
    intonation: /pergunt|\btom\b|entona|subind|descend/iu,
    pace: /pausa|devagar|rápid|depressa|lent|ritmo|arrastad|hesit/iu,
  },
  en: {
    volume: /loud|soft|quiet|whisper|shout|yell|scream|hush|murmur|gentl/iu,
    energy: /excit|energ|tired|calm|lively|determin|hesitat|giv(e|ing) up|flat|deflat|enthusias|sleepy/iu,
    mood: /sad|happ|cheer|warm|tender|angr|annoy|afraid|scared|worr|unsure|insecure|hope|sincere|surpris|confus|proud|relie|upset|glum/iu,
    intonation: /question|asking|rising|falling|intonation|\btone\b/iu,
    pace: /pause|slow|fast|quick|rush|pace|drawn/iu,
  },
};

/** A hint of the line: the expression, pose or punctuation (`question`, `exclamation`, `hesitation`) it comes from, and its words. */
export type Hint = Readonly<{ source: string; text: string }>;

/** The hints that say nothing about a side the direction already speaks to. */
export function hintsBeside(hints: readonly Hint[], direction: string, language: Language): Hint[] {
  const words = AXIS_WORDS[language.code()];
  const spoken = (axis: Axis) => words[axis].test(direction);
  return hints.filter((hint) => !(HINT_AXES[hint.source] ?? []).some(spoken));
}
