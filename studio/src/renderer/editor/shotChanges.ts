// The named shot of a line ("Plano" in "Neste momento"): which pickers each type asks, the shot written from them and the
// check's problems about it. Core's schema shapes it: `{ type, who? }`, `who` one id or a pair.
import type { EditorProblem, LineJson } from '../../shared/script.ts';

/** What a shot can frame: the characters on stage, and the props and extras (for an insert). */
export type ShotLists = Readonly<{ characters: readonly string[]; inserts: readonly string[] }>;
/** A shot as the pickers hold it: the type (none: automatic) and who, one id per picker. */
export type ShotForm = Readonly<{ type: string | undefined; who: readonly (string | undefined)[] }>;
type Slots = Readonly<{ count: number; list: keyof ShotLists }>;

const ONE: Slots = { count: 1, list: 'characters' };
const NONE: Slots = { count: 0, list: 'characters' };
// How many subjects each type frames and where they come from (the check's own counts).
const SLOTS: Readonly<Record<string, Slots>> = { wide: NONE, close: ONE, medium: ONE, reaction: ONE, two: { count: 2, list: 'characters' }, insert: { count: 1, list: 'inserts' } };

/** The pickers a type asks after the type itself (none for wide, or no type). */
export const shotSlotsOf = (type: string | undefined): Slots => (type !== undefined && Object.hasOwn(SLOTS, type) ? SLOTS[type]! : NONE);

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);
const idsOf = (who: unknown): string[] => (Array.isArray(who) ? who : [who]).filter((id): id is string => typeof id === 'string');

/** The line's shot as the pickers show it (anything that is not a shot reads as automatic). */
export function shotFormOf(line: LineJson): ShotForm {
  const shot = line.shot;
  if (!isObject(shot) || typeof shot.type !== 'string') return { type: undefined, who: [] };
  return { type: shot.type, who: idsOf(shot.who) };
}

// Each picker keeps its id while the list still offers it (and it is not already taken); an empty one takes the first free.
function pickedOf(who: ShotForm['who'], options: readonly string[], count: number): string[] {
  return [...Array(count).keys()].map((at) => who[at]).reduce<string[]>((picked, id) => {
    const next = id !== undefined && options.includes(id) && !picked.includes(id) ? id : options.find((option) => !picked.includes(option));
    return next === undefined ? picked : [...picked, next];
  }, []);
}

/** The shot written from the pickers: none without a type; `who` left out when the stage has too few (the check says so). */
export function filledShot({ type, who }: ShotForm, lists: ShotLists): Readonly<Record<string, unknown>> | undefined {
  if (type === undefined) return undefined;
  const { count, list } = shotSlotsOf(type);
  const picked = pickedOf(who, lists[list], count);
  if (count === 0 || picked.length < count) return { type };
  return { type, who: count === 1 ? picked[0] : picked };
}

/** The props and extras an insert can frame: every id named on stage that is not of the cast. */
export const insertIdsOf = (names: Readonly<Record<string, string>>, cast: readonly string[]): readonly string[] => Object.keys(names).filter((id) => !cast.includes(id));

// The check's shot rules name the shot in their messages ("plano …"); a schema problem names the field.
const SHOT_MESSAGE = /\bplano\b/;

/** A problem of the line's shot: on its field, or one of the check's shot rules. */
export const isShotProblem = ({ field, message }: EditorProblem): boolean => field === 'shot' || (field === null && SHOT_MESSAGE.test(message));
