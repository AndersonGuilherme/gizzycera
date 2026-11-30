// Who and what is on stage when a line starts, for "Neste momento" to offer: the elements of its scenario after the
// lines above added, took out or sent off screen (`exit-*`), and the characters with a body (with hands, for holding).
import type { LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import type { EditorCastMember, LineJson } from '../../shared/script.ts';
import { idOf, isScenario, KINDS, LISTS, listOf, sceneAt, withKey, type Json, type Kind } from './sceneElements.ts';
import type { SceneJson } from './sceneTemplates.ts';

// What the stage reads of a cast member (its name and hands may be left out).
type Member = Pick<EditorCastMember, 'id' | 'body'> & Partial<EditorCastMember>;
/** An element on stage: its id and the library item it draws. */
export type StageElement = Readonly<{ kind: Kind; id: string; libraryId: string }>;

// A list after a line's changes: what it takes out goes, what it adds (it names a library item) comes; a patch changes no id.
function changedList(kind: Kind, base: readonly Json[], changes: readonly Json[]): readonly Json[] {
  const removed = new Set(changes.filter((change) => change.remove === true).map((change) => idOf(kind, change)));
  return [...base.filter((element) => !removed.has(idOf(kind, element))), ...changes.filter((change) => change[kind] !== undefined && change.remove !== true)];
}

const changedScene = (scene: SceneJson, line: Json): SceneJson =>
  KINDS.reduce((current, kind) => withKey(current, LISTS[kind], changedList(kind, listOf(current, kind), listOf(line, kind))) as SceneJson, scene);

const charactersOf = (scene: SceneJson | undefined): readonly Json[] => (Array.isArray(scene?.characters) ? (scene.characters as Json[]) : []);
const LEAVES = /^exit-/;
const COMES = /^enter-/;

// Who is off screen after these lines' moves: an `exit-*` sends one off, an `enter-*` brings it back.
function awayAfter(lines: readonly LineJson[]): ReadonlySet<string> {
  const away = new Set<string>();
  const moves = lines.flatMap((line) => (Array.isArray(line.moves) ? (line.moves as Json[]) : []));
  moves.forEach(({ who, path }) => [LEAVES.test(String(path)) && away.add(String(who)), COMES.test(String(path)) && away.delete(String(who))]);
  return away;
}

function withoutAway(scene: SceneJson, away: ReadonlySet<string>): SceneJson {
  const lists = KINDS.reduce((current, kind) => withKey(current, LISTS[kind], listOf(current, kind).filter((element) => !away.has(idOf(kind, element)))) as SceneJson, scene);
  return withKey(lists, 'characters', charactersOf(scene).filter(({ character }) => !away.has(String(character)))) as SceneJson;
}

/** The stage a line starts from: its scenario after the lines above it (in the same scene) changed it and moved off screen. */
export function stageSceneAt(lines: readonly LineJson[], index: number): SceneJson | undefined {
  const at = sceneAt(lines, index);
  if (!isScenario(at?.scene)) return undefined;
  const changed = lines.slice(at.index + 1, index).reduce(changedScene, at.scene);
  return withoutAway(changed, awayAfter(lines.slice(at.index, index)));
}

/** What is off screen when the line starts (sent off by an `exit-*` above it in the scene): only an entrance brings it back. */
export function awayIdsAt(lines: readonly LineJson[], index: number): readonly string[] {
  const at = sceneAt(lines, index);
  return isScenario(at?.scene) ? [...awayAfter(lines.slice(at.index, index))] : [];
}

// What stands on stage while the line plays: the scenario it opens, or `scene` (the stage above it) after its own changes.
const stageOf = (line: LineJson, scene: unknown): SceneJson | undefined => {
  if (isScenario(line.scene)) return line.scene;
  return isScenario(scene) ? changedScene(scene, line) : undefined;
};

/** The elements on stage during the line, with the library item each draws. */
export function stageElementsOf(line: LineJson, scene: unknown): readonly StageElement[] {
  const stage = stageOf(line, scene) ?? {};
  return KINDS.flatMap((kind) => listOf(stage, kind).map((element) => ({ kind, id: idOf(kind, element), libraryId: String(element[kind] ?? '') })));
}

const castOn = (stage: SceneJson | undefined, cast: readonly Member[], has: (member: Member) => boolean): readonly string[] =>
  charactersOf(stage).flatMap(({ character }) => (cast.some((member) => member.id === character && has(member)) ? [String(character)] : []));

/** The characters with a body on stage during the line (`scene`: the stage above it, for a line that does not open one). */
export const charactersOn = (line: LineJson, scene: unknown, cast: readonly Member[]): readonly string[] => castOn(stageOf(line, scene), cast, (member) => member.body);
/** The characters on stage with hands: only they hold, give and throw. */
export const handsOn = (line: LineJson, scene: unknown, cast: readonly Member[]): readonly string[] => castOn(stageOf(line, scene), cast, (member) => member.hands === true);

/** The characters on stage with arms (the rigs with hands): only they touch, high-five, hold hands and hug. */
export const armedOn = handsOn;
/** What a touch can reach during the line: the characters with a body, then the extras (animals) on stage. */
export const touchableOn = (line: LineJson, scene: unknown, cast: readonly Member[]): readonly string[] =>
  [...charactersOn(line, scene, cast), ...stageElementsOf(line, scene).filter(({ kind }) => kind === 'animal').map(({ id }) => id)];

type Holding = ReadonlyMap<string, string>;
// Who holds each prop after a line: a hold puts it in a hand, a give in the receiver's, a throw sends it off.
const HANDLING: Readonly<Record<'hold' | 'give' | 'throw', (holding: Map<string, string>, change: Json) => unknown>> = {
  hold: (holding, { character, prop }) => holding.set(String(prop), String(character)),
  give: (holding, { to, prop }) => holding.set(String(prop), String(to)),
  throw: (holding, { prop }) => holding.delete(String(prop)),
};

// As core: a prop attached to a character with no anchor, or the hand's, hangs in its hand.
const inHand = (at: unknown): at is Json => typeof at === 'object' && at !== null && typeof (at as Json).of === 'string' && ((at as Json).anchor ?? 'hand') === 'hand';

// The props the line's scene (or the line itself) attaches to a hand, then what it holds, gives and throws.
const heldAfter = (holding: Holding, line: LineJson): Holding => {
  const next = new Map(holding);
  listOf(isScenario(line.scene) ? line.scene : line, 'prop').forEach((prop) => inHand(prop.at) && next.set(idOf('prop', prop), String(prop.at.of)));
  Object.entries(HANDLING).forEach(([field, handle]) => typeof line[field] === 'object' && line[field] !== null && handle(next, line[field] as Json));
  return next;
};

/** The props `who` holds while the line plays: what the scene and its lines down to this one put in its hand and left there. */
export function heldBy(lines: readonly LineJson[], index: number, who: string | undefined): readonly string[] {
  const holding = lines.slice(sceneAt(lines, index)?.index ?? index, index + 1).reduce(heldAfter, new Map<string, string>());
  return [...holding].flatMap(([prop, holder]) => (holder === who ? [prop] : []));
}

/** What can move during the line: the elements on stage for it, then the characters with a body. */
export const movableIds = (line: LineJson, scene: unknown, cast: readonly Member[]): readonly string[] =>
  [...stageElementsOf(line, scene).map(({ id }) => id), ...charactersOn(line, scene, cast)];

type EntryTest = (entry: LibraryEntry) => boolean;

// The props on stage whose library item passes `test`.
const propIdsWhere = (elements: readonly StageElement[], entries: readonly LibraryEntry[], test: EntryTest): readonly string[] =>
  elements.filter(({ kind, libraryId }) => kind === 'prop' && entries.some((entry) => entry.kind === 'prop' && entry.id === libraryId && test(entry))).map(({ id }) => id);

/** The props a hand can hold during the line (`scene`: the stage above it; the line's own scene by default). */
export const holdableIds = (line: LineJson, entries: readonly LibraryEntry[], scene: unknown = line.scene): readonly string[] =>
  propIdsWhere(stageElementsOf(line, scene), entries, (entry) => entry.holdable);
/** The props that open and close. */
export const openableIds = (line: LineJson, entries: readonly LibraryEntry[], scene: unknown = line.scene): readonly string[] =>
  propIdsWhere(stageElementsOf(line, scene), entries, (entry) => entry.motions.includes('open'));
/** The props with a light of their own (a lamp, a screen). */
export const lightableIds = (line: LineJson, entries: readonly LibraryEntry[], scene: unknown = line.scene): readonly string[] =>
  propIdsWhere(stageElementsOf(line, scene), entries, (entry) => entry.motions.includes('light'));
