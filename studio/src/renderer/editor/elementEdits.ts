// The script edits "Elementos da cena" makes, each one step to undo: a whole line changed at once, keyed by element
// and field (a drag or a run of nudges on one element is one step; an addition is a step of its own).
import type { LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import type { LineJson, ScriptJson } from '../../shared/script.ts';
import { freshElementId, takenIdsAt, withElementAmong } from './sceneElements.ts';

type LineChange = (line: LineJson) => LineJson;
/** What to add, where, and the cast ids (an element's id must not be a character's). */
export type AdditionRequest = Readonly<{ entry: LibraryEntry; place: unknown; cast: readonly string[] }>;

/** The undo key of a change of one field of one element of a line. */
export const elementEditKey = (index: number, id: string, field: string): string => `${index}.element.${id}.${field}`;

/** The script with one line changed (from the line as it is in this script). */
export function withLineChanged(script: ScriptJson, index: number, change: LineChange): ScriptJson {
  return { ...script, lines: script.lines.map((line, at) => (at === index ? change(line) : line)) };
}

/** The addition of a library item to a line: the fresh id it gets (avoiding the whole scene run and the cast) and the change. */
export function elementAddition(script: ScriptJson, index: number, { entry, place, cast }: AdditionRequest): Readonly<{ id: string; change: LineChange }> {
  const taken = [...takenIdsAt(script.lines, index), ...cast];
  const line = script.lines[index]!;
  return { id: freshElementId(line, entry.id, taken), change: (current) => withElementAmong(current, { entry, place, taken }) };
}
