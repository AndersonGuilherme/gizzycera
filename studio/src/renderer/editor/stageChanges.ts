// "Neste momento": what a line makes happen on stage when it starts — the moves, a hold, give, throw or point, the
// wind, the lights, a prop opening or its own light. Each is a field of the line (core's StageChanges).
import type { CheckedMove, LineJson } from '../../shared/script.ts';
import { idOf, isScenario, listOf, withElementPatch, withKey, type Json } from './sceneElements.ts';

export { awayIdsAt, charactersOn, handsOn, holdableIds, lightableIds, movableIds, openableIds, stageElementsOf, stageSceneAt } from './stageCast.ts';

export type StageField = 'moves' | 'hold' | 'give' | 'throw' | 'point' | 'wind' | 'lights' | 'open' | 'touch' | 'highFive' | 'holdHands' | 'release' | 'hug' | 'shot';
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

// The paths that aim somewhere: an arc and a bounce must (core refuses them without `to`), an entrance may.
const AIMED: Readonly<Record<string, 'required' | 'optional'>> = { arc: 'required', bounce: 'required', 'enter-left': 'optional', 'enter-right': 'optional' };
/** Where a new move or a required target aims first. */
const FIRST_TARGET = 'center';

const ENTRANCE = /^enter-/;
/** Who a move on `path` can move: what is on stage, and for an entrance also what left it before. */
export const whoFor = (path: string, movable: readonly string[], away: readonly string[]): readonly string[] => (ENTRANCE.test(path) ? [...movable, ...away] : movable);

/** A new move: the first free element on stage on an arc; else the first that left, coming back in; else none. */
export function firstMove(movable: readonly string[], away: readonly string[], moving: readonly string[]): MoveJson | undefined {
  const onStage = movable.find((id) => !moving.includes(id));
  if (onStage) return { who: onStage, path: 'arc', to: FIRST_TARGET };
  const left = away.find((id) => !moving.includes(id));
  return left === undefined ? undefined : { who: left, path: 'enter-left' };
}

/** Whether a path aims at a target: one it must have, one it may have, or none. */
export const aimOf = (path: string): 'required' | 'optional' | undefined => AIMED[path];

/** The move on another path: a target kept where the path aims, given where it must, dropped where it has none. */
export function onPath(move: MoveJson, path: string): MoveJson {
  const aim = aimOf(path);
  const to = aim && (move.to ?? (aim === 'required' ? FIRST_TARGET : undefined));
  return withKey({ ...move, path }, 'to', to) as MoveJson;
}

/**
 * How a move's duration stands against the safe minimum of the last check: `automatic` (no minimum known: empty is the
 * engine's own pace), `pending` (the check saw another path or target: its minimum is stale), `safe` or `below`.
 */
export type Standing = Readonly<{ state: 'automatic' | 'pending' | 'safe' | 'below'; seconds?: number }>;

const sameAim = (checked: CheckedMove, move: MoveJson): boolean => checked.path === move.path && JSON.stringify(checked.to) === JSON.stringify(move.to);

export function standingOf(checked: readonly CheckedMove[], index: number, move: MoveJson): Standing {
  const mine = checked.filter(({ line, who }) => line === index && who === move.who);
  if (mine.length === 0) return { state: 'automatic' };
  if (!mine.every((known) => sameAim(known, move))) return { state: 'pending' };
  const seconds = Math.max(...mine.map((known) => known.seconds));
  return { state: move.duration !== undefined && move.duration < seconds ? 'below' : 'safe', seconds };
}

export type Interaction = 'hold' | 'give' | 'throw' | 'point';
/** The lists "Neste momento" offers: characters with hands, any character with a body, holdable props, aims. */
export type StageLists = Readonly<Record<'hands' | 'characters' | 'holdable' | 'targets', readonly string[]>>;
/** One field of an interaction and the list it picks from; `optional` may stay empty (a throw without a target). */
export type Slot = Readonly<{ key: string; list: keyof StageLists; optional?: true }>;

/** The fields of each interaction; the first is who does it (empty: the interaction goes). Holding needs hands. */
export const INTERACTIONS: Readonly<Record<Interaction, readonly Slot[]>> = {
  hold: [{ key: 'character', list: 'hands' }, { key: 'prop', list: 'holdable' }],
  give: [{ key: 'from', list: 'hands' }, { key: 'to', list: 'hands' }, { key: 'prop', list: 'holdable' }],
  throw: [{ key: 'character', list: 'hands' }, { key: 'prop', list: 'holdable' }, { key: 'to', list: 'targets', optional: true }],
  point: [{ key: 'character', list: 'characters' }, { key: 'at', list: 'targets' }],
};

/** The interaction with each empty required field set to the first option no other field already uses. */
export function filled(kind: Interaction, current: Json, lists: StageLists): Json {
  return INTERACTIONS[kind].reduce((value, slot) => {
    if (value[slot.key] !== undefined || slot.optional) return value;
    const taken = Object.values(value);
    return withKey(value, slot.key, lists[slot.list].find((option) => !taken.includes(option)));
  }, current);
}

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

/** A prop's own light as the choice shows it: lit, put out, or left as it was. */
export type LitChoice = 'on' | 'off' | 'unset';
const LIT_CHOICES: Readonly<Record<LitChoice, boolean | undefined>> = { on: true, off: false, unset: undefined };
export const LIT_CHOICE_ORDER = Object.keys(LIT_CHOICES) as LitChoice[];
export const litChoiceOf = (line: LineJson, id: string): LitChoice => LIT_CHOICE_ORDER.find((choice) => LIT_CHOICES[choice] === litOf(line, id))!;
export const litOfChoice = (choice: LitChoice): boolean | undefined => LIT_CHOICES[choice];
