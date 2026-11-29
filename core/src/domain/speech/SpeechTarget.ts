import type { Audience } from '../project/Audience.ts';
import type { Language } from '../values/Language.ts';

/** Target speech pace in words per second, by audience and language code. */
const TARGETS: Readonly<Record<Audience, Readonly<Record<string, number>>>> = {
  general: { 'pt-BR': 2.2, en: 2.6 },
  kids: { 'pt-BR': 2.0, en: 2.3 },
};

/** The words per second the voice should reach, or `undefined` (no audience: today's behaviour). */
export function speechTargetOf(audience: Audience | undefined, language: Language): number | undefined {
  if (!audience) return undefined;
  return TARGETS[audience][language.code()];
}
