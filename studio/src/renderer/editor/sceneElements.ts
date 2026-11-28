// "Elementos da cena": the props and animals of a line, as rows, and the edits the editor makes to them. A line that
// opens a scenario keeps them in its scene; any other line keeps its own changes (`props`/`extras` with an `id`).
import type { LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import { ELEMENT_POSITIONS } from 'gizzycera-core/src/presentation/studio/stagePlaces.ts';
import type { LineJson } from '../../shared/script.ts';
import { isScene, type SceneJson } from './sceneTemplates.ts';

type Kind = LibraryEntry['kind'];
type Json = Readonly<Record<string, unknown>>;

/** One element of a line: `libraryId` is the library item ('' for a change of an element placed above). */
export type ElementItem = Readonly<{ kind: Kind; id: string; libraryId: string; place?: unknown; motion?: string; colors?: Readonly<Record<string, string>>; layer?: string }>;
export type Addition = Readonly<{ entry: LibraryEntry; place: unknown; taken?: readonly string[] }>;
type Box = Readonly<{ left: number; top: number; width: number; height: number }>;

const KINDS: readonly Kind[] = ['prop', 'animal'];
const LISTS: Readonly<Record<Kind, 'props' | 'extras'>> = { prop: 'props', animal: 'extras' };

const textOf = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);
const isScenario = (scene: unknown): scene is SceneJson => isScene(scene) && scene.type === 'scenario';
const listOf = (holder: Json, kind: Kind): readonly Json[] => (Array.isArray(holder[LISTS[kind]]) ? (holder[LISTS[kind]] as Json[]) : []);
// As core: an element without an `id` is called by its library item.
const idOf = (kind: Kind, element: Json): string => textOf(element.id) ?? textOf(element[kind]) ?? '';
const holderOf = (line: LineJson): Json => (isScenario(line.scene) ? line.scene : line);

function withKey(holder: Json, key: string, value: unknown): Json {
  const rest = Object.fromEntries(Object.entries(holder).filter(([name]) => name !== key));
  return value === undefined ? rest : { ...rest, [key]: value };
}

// The line with one of its lists changed (an emptied list goes).
function withList(line: LineJson, kind: Kind, change: (list: readonly Json[]) => readonly Json[]): LineJson {
  const next = change(listOf(holderOf(line), kind));
  const value = next.length > 0 ? next : undefined;
  if (isScenario(line.scene)) return { ...line, scene: withKey(line.scene, LISTS[kind], value) };
  return withKey(line, LISTS[kind], value) as LineJson;
}

const itemOf = (kind: Kind, element: Json): ElementItem => ({
  kind, id: idOf(kind, element), libraryId: textOf(element[kind]) ?? '', place: element.position, motion: textOf(element.motion),
  colors: element.colors as ElementItem['colors'], layer: textOf(element.layer),
});

/** The rows of a line: the lists of the scenario it opens, or else its own changes (removals left out); none for another scene. */
export function elementsOf(line: LineJson): readonly ElementItem[] {
  if (line.scene !== undefined && !isScenario(line.scene)) return [];
  const holder = holderOf(line);
  return KINDS.flatMap((kind) => listOf(holder, kind).filter((element) => element.remove !== true).map((element) => itemOf(kind, element)));
}

const idsIn = (holder: Json): readonly string[] => KINDS.flatMap((kind) => listOf(holder, kind).map((element) => idOf(kind, element)));

/** `base`, or `base-2`, `base-3`…: never an id the line (or `taken`) has, never a position name. */
export function freshElementId(line: LineJson, base: string, taken: readonly string[] = []): string {
  const scene = isScenario(line.scene) ? idsIn(line.scene) : [];
  const used = new Set<string>([...ELEMENT_POSITIONS, ...taken, ...scene, ...idsIn(line)]);
  if (!used.has(base)) return base;
  let number = 2;
  while (used.has(`${base}-${number}`)) number += 1;
  return `${base}-${number}`;
}

/** Adds a library item with a fresh id (`taken`: the ids already on stage there, as the elements placed above). */
export function withElementAmong(line: LineJson, { entry, place, taken = [] }: Addition): LineJson {
  const element = { [entry.kind]: entry.id, id: freshElementId(line, entry.id, taken), position: place };
  return withList(line, entry.kind, (list) => [...list, element]);
}

/** Adds a library item at `place`: into the scene the line opens, or as a change of the line. */
export const withElement = (line: LineJson, entry: LibraryEntry, place: unknown): LineJson => withElementAmong(line, { entry, place });

const kindOf = (line: LineJson, id: string): Kind | undefined => KINDS.find((kind) => listOf(holderOf(line), kind).some((element) => idOf(kind, element) === id));
// Of an element the line does not hold: the one list the line already has (an inherited element's change goes there).
const onlyListOf = (line: LineJson): Kind | undefined => {
  const present = KINDS.filter((kind) => Array.isArray(holderOf(line)[LISTS[kind]]));
  return present.length === 1 ? present[0] : undefined;
};

/**
 * Takes an element out: dropped from the scene or from the line's additions; any other change of the line, or an
 * element placed above, becomes `{ id, remove: true }`. `kind`: of an element placed above (else it is looked up in the
 * line); not known, nothing changes.
 */
export function withoutElement(line: LineJson, id: string, kind = kindOf(line, id) ?? onlyListOf(line)): LineJson {
  if (!kind) return line;
  const others = (list: readonly Json[]) => list.filter((element) => idOf(kind, element) !== id);
  const added = listOf(holderOf(line), kind).some((element) => idOf(kind, element) === id && element[kind] !== undefined);
  if (isScenario(line.scene) || added) return withList(line, kind, others);
  return withList(line, kind, (list) => [...others(list), { id, remove: true }]);
}

const patched = (element: Json, patch: Json): Json => Object.entries(patch).reduce((result, [key, value]) => withKey(result, key, value), element);

/** Changes fields of one element (a field set to undefined leaves it). */
export function withElementPatch(line: LineJson, id: string, patch: Json): LineJson {
  const kind = kindOf(line, id);
  if (!kind) return line;
  return withList(line, kind, (list) => list.map((element) => (idOf(kind, element) === id ? patched(element, patch) : element)));
}

/** The scene a line plays in: the one it opens or the last one above it (with the index of the line that opens it). */
export function sceneAt(lines: readonly LineJson[], index: number): Readonly<{ index: number; scene: SceneJson }> | undefined {
  const opening = lines.slice(0, index + 1).findLastIndex((line) => isScene(line.scene));
  return opening < 0 ? undefined : { index: opening, scene: lines[opening]!.scene as SceneJson };
}

/** The element ids of a line's scene run: its scene and every line from that scene's opening to the next scene. */
export function takenIdsAt(lines: readonly LineJson[], index: number): readonly string[] {
  const from = sceneAt(lines, index)?.index ?? 0;
  const next = lines.findIndex((line, at) => at > index && isScene(line.scene));
  return lines.slice(from, next < 0 ? lines.length : next).flatMap((line) => [...(isScenario(line.scene) ? idsIn(line.scene) : []), ...idsIn(line)]);
}

/** A frame fraction kept inside the frame, with two decimals. */
export const hundredths = (value: number): number => Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;

/** Where the pointer is on the preview, as fractions of the frame (two decimals, kept inside it). */
export function positionFromPointer(box: Box, pointer: Readonly<{ x: number; y: number }>): Readonly<{ x: number; y: number }> {
  return { x: hundredths((pointer.x - box.left) / box.width), y: hundredths((pointer.y - box.top) / box.height) };
}

/** The language the library names are shown in: the project's (the language of the video). */
export const namesLanguageOf = (language: string): 'pt-BR' | 'en' => (language === 'en' ? 'en' : 'pt-BR');

const folded = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Whether the entry's name or one of its tags, in `language`, holds the search (accents and case ignored); an empty search: yes. */
export function matchesSearch(entry: LibraryEntry, query: string, language: 'pt-BR' | 'en'): boolean {
  const wanted = folded(query.trim());
  return [entry.names[language], ...entry.tags[language]].some((text) => folded(text).includes(wanted));
}
