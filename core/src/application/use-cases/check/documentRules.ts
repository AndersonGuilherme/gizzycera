import { InsertLayout } from '../../../domain/insert/insertLayout.ts';
import type { InsertJson } from '../../../domain/script/Insert.ts';
import { AspectRatio } from '../../../domain/values/AspectRatio.ts';
import type { SceneLibrary } from '../../ports/SceneLibrary.ts';
import type { LineRule } from './CheckRule.ts';
import { insertsOf } from './insertRules.ts';

// Both aspects, whatever the project's: an episode is cut for 9:16 as well, where the pages stack.
const ASPECTS = [AspectRatio.of('16:9'), AspectRatio.of('9:16')] as const;

function problemsIn(insert: InsertJson, library: SceneLibrary): string[] {
  const sizes = (id: string) => library.prop(id)?.viewBox;
  return ASPECTS.flatMap((aspect) => {
    const problems = InsertLayout.for(insert, aspect, { sizes }).document?.problems ?? [];
    return problems.map((problem) => `${problem} em ${aspect.text()}`);
  });
}

/** A document insert must fit its pages in both aspects: each text that does not fit (even at the smallest type) is a warning naming the aspect. */
export function documentFitRule(library: SceneLibrary): LineRule {
  return ({ line }) => insertsOf(line).flatMap(({ beat, insert }) => {
    if (insert.document === undefined) return [];
    const where = beat === undefined ? '' : `beat ${beat}: `;
    return problemsIn(insert, library).map((problem) => `${where}${problem}`);
  });
}
