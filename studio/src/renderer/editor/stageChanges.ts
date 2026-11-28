// "Neste momento": what a line makes happen on stage when it starts — the moves, a hold, give, throw or point, the
// wind, the lights, a prop opening or its own light. Each is a field of the line (core's StageChanges).
import type { LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import type { EditorCastMember, LineJson } from '../../shared/script.ts';
import { idOf, isScenario, KINDS, LISTS, listOf, sceneAt, withElementPatch, withKey, type Json, type Kind } from './sceneElements.ts';
import type { SceneJson } from './sceneTemplates.ts';

export type StageField = 'moves' | 'hold' | 'give' | 'throw' | 'point' | 'wind' | 'lights' | 'open';
/** A move as the script writes it (`duration` in seconds; none: the engine's safe, comfortable pace). */
export type MoveJson = Readonly<{ who: string; path: string; to?: unknown; duration?: number }>;

const isMove = (value: unknown): value is MoveJson => typeof value === 'object' && value !== null && typeof (value as Json).who === 'string' && typeof (value as Json).path === 'string';

/** The moves of a line, as written (anything that is not a move is left out). */
export const movesOf = (line: LineJson): readonly MoveJson[] => (Array.isArray(line.moves) ? line.moves.filter(isMove) : []);

const withMoves = (line: LineJson, moves: readonly unknown[]): LineJson => withKey(line, 'moves', moves.length > 0 ? moves : undefined) as LineJson;
const written = (line: LineJson): readonly unknown[] => (Array.isArray(line.moves) ? line.moves : []);
const sameWho = (who: string) => (move: unknown) => isMove(move) && move.who === who;

/** The line with `move`: in place of the move of the same `who`, else after the others. */
export function withMove(line: LineJson, move: MoveJson): LineJson {
  const moves = written(line);
  if (!moves.some(sameWho(move.who))) return withMoves(line, [...moves, move]);
  return withMoves(line, moves.map((current) => (sameWho(move.who)(current) ? move : current)));
}

/** The line without the move of `who` (an emptied list goes). */
export const withoutMove = (line: LineJson, who: string): LineJson => withMoves(line, written(line).filter((move) => !sameWho(who)(move)));

/** The line with an interaction or a reaction set (undefined removes the field). */
export const withStageField = (line: LineJson, field: Exclude<StageField, 'moves'>, value: unknown): LineJson => withKey(line, field, value) as LineJson;

// A list after a line's changes: what it takes out goes, what it adds (it names a library item) comes; a patch changes no id.
function changedList(kind: Kind, base: readonly Json[], changes: readonly Json[]): readonly Json[] {
  const removed = new Set(changes.filter((change) => change.remove === true).map((change) => idOf(kind, change)));
  return [...base.filter((element) => !removed.has(idOf(kind, element))), ...changes.filter((change) => change[kind] !== undefined && change.remove !== true)];
}

const changedScene = (scene: SceneJson, line: Json): SceneJson =>
  KINDS.reduce((current, kind) => withKey(current, LISTS[kind], changedList(kind, listOf(current, kind), listOf(line, kind))) as SceneJson, scene);

/** The stage a line starts from: its scenario with the elements the lines above it (in the same scene) added or took out. */
export function stageSceneAt(lines: readonly LineJson[], index: number): SceneJson | undefined {
  const at = sceneAt(lines, index);
  if (!isScenario(at?.scene)) return undefined;
  return lines.slice(at.index + 1, index).reduce(changedScene, at.scene);
}

// What stands on stage while the line plays: the scenario it opens, or `scene` (the stage above it) after its own changes.
const stageOf = (line: LineJson, scene: unknown): SceneJson | undefined => {
  if (isScenario(line.scene)) return line.scene;
  return isScenario(scene) ? changedScene(scene, line) : undefined;
};

const charactersOf = (scene: SceneJson | undefined): readonly string[] =>
  (Array.isArray(scene?.characters) ? (scene.characters as Json[]) : []).flatMap(({ character }) => (typeof character === 'string' ? [character] : []));

/** The characters with a body on stage during the line (`scene`: the stage above it, for a line that does not open one). */
export function charactersOn(line: LineJson, scene: unknown, cast: readonly EditorCastMember[]): readonly string[] {
  return charactersOf(stageOf(line, scene)).filter((id) => cast.some((member) => member.id === id && member.body));
}

/** What can move during the line: the elements on stage for it, then the characters with a body. */
export function movableIds(line: LineJson, scene: unknown, cast: readonly EditorCastMember[]): readonly string[] {
  const stage = stageOf(line, scene);
  const elements = stage ? KINDS.flatMap((kind) => listOf(stage, kind).map((element) => idOf(kind, element))) : [];
  return [...elements, ...charactersOn(line, scene, cast)];
}

type EntryTest = (entry: LibraryEntry) => boolean;

// The props on stage whose library item passes `test`.
function propIdsWhere(stage: SceneJson | undefined, entries: readonly LibraryEntry[], test: EntryTest): readonly string[] {
  const props = listOf(stage ?? {}, 'prop');
  const passes = (element: Json) => entries.some((entry) => entry.kind === 'prop' && entry.id === element.prop && test(entry));
  return props.filter(passes).map((element) => idOf('prop', element));
}

/** The props a hand can hold during the line (`scene`: the stage above it; the line's own scene by default). */
export const holdableIds = (line: LineJson, entries: readonly LibraryEntry[], scene: unknown = line.scene): readonly string[] =>
  propIdsWhere(stageOf(line, scene), entries, (entry) => entry.holdable);
/** The props that open and close. */
export const openableIds = (line: LineJson, entries: readonly LibraryEntry[], scene: unknown = line.scene): readonly string[] =>
  propIdsWhere(stageOf(line, scene), entries, (entry) => entry.motions.includes('open'));
/** The props with a light of their own (a lamp, a screen). */
export const lightableIds = (line: LineJson, entries: readonly LibraryEntry[], scene: unknown = line.scene): readonly string[] =>
  propIdsWhere(stageOf(line, scene), entries, (entry) => entry.motions.includes('light'));

const ownProp = (line: LineJson, id: string): Json | undefined => listOf(isScenario(line.scene) ? line.scene : line, 'prop').find((element) => idOf('prop', element) === id);

/** Whether the line lights the prop (true), puts it out (false) or leaves it (undefined). */
export const litOf = (line: LineJson, id: string): boolean | undefined => {
  const lit = ownProp(line, id)?.lit;
  return typeof lit === 'boolean' ? lit : undefined;
};

// A change that now only names its prop changes nothing: it goes (and an emptied list with it).
const withoutBare = (line: LineJson): LineJson => {
  const props = listOf(line, 'prop').filter((element) => Object.keys(element).some((key) => key !== 'id'));
  return withKey(line, 'props', props.length > 0 ? props : undefined) as LineJson;
};

/** The line lighting the prop, putting it out, or (undefined) leaving it as it was. */
export function withPropLit(line: LineJson, id: string, lit: boolean | undefined): LineJson {
  if (ownProp(line, id)) return isScenario(line.scene) ? withElementPatch(line, id, { lit }) : withoutBare(withElementPatch(line, id, { lit }));
  if (lit === undefined) return line;
  return { ...line, props: [...listOf(line, 'prop'), { id, lit }] };
}
