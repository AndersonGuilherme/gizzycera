import type { PairJson, StageChanges, TouchJson } from '../script/StageElements.ts';
import { closeMatches } from './closeMatches.ts';
import { extraIdOf, kindIn, notOnStage, propIn } from './elementList.ts';
import type { HandHold, StageOutcome, StageScene, StageStep } from './elementList.ts';
import { heldAfterHug, heldWith, heldWithout } from './handHolds.ts';
import { freeHoldHands, freeHug } from './linePairs.ts';
import { missingOf } from './stageInteractions.ts';

const unchanged = (stage: StageScene): StageOutcome => ({ scene: stage.scene });

/** Whether the prop hangs on `character`'s hand (an attachment with no anchor is the hand). */
function inHandOf(stage: StageScene, prop: string, character: string): boolean {
  const at = propIn(stage.scene, prop)?.at;
  return at?.of === character && (at.anchor ?? 'hand') === 'hand';
}

/** Who is on stage: its characters and its extras. */
const onStage = (stage: StageScene): string[] => [...stage.scene.characters.map(({ character }) => character), ...(stage.scene.extras ?? []).map(extraIdOf)];

/** An id not on stage, with the ones on stage that look like it (a mistyped name). */
function missingHere(stage: StageScene, id: string): StageOutcome {
  const close = closeMatches(id, onStage(stage));
  return close.length === 0 ? notOnStage(id) : { problem: `"${id}" não está em cena nesta fala (talvez: ${close.join(', ')})` };
}

const TOUCHABLE: ReadonlySet<string | undefined> = new Set(['character', 'extra']);

/** The first of the toucher (a character), the target (a character or an extra) and the prop that is not on stage. */
function touchMissing(stage: StageScene, event: TouchJson): string | undefined {
  if (missingOf(stage, [[event.by, 'character']]) !== undefined) return event.by;
  if (!TOUCHABLE.has(kindIn(stage.scene, event.target))) return event.target;
  return event.with === undefined ? undefined : missingOf(stage, [[event.with, 'prop']]);
}

/** A touch changes no state; its prop must be in the toucher's hand. */
function touched(stage: StageScene, event: TouchJson): StageOutcome {
  const missing = touchMissing(stage, event);
  if (missing !== undefined) return missing === event.with ? notOnStage(missing) : missingHere(stage, missing);
  if (event.with !== undefined && !inHandOf(stage, event.with, event.by)) return { problem: `"${event.with}" não está na mão de ${event.by}` };
  return unchanged(stage);
}

/** Both characters of a pair must be on stage. */
function paired(stage: StageScene, pair: readonly [string, string]): StageOutcome {
  const missing = missingOf(stage, pair.map((id) => [id, 'character'] as const));
  return missing === undefined ? unchanged(stage) : missingHere(stage, missing);
}

const pairOf = (stage: StageScene, event: PairJson): StageOutcome => paired(stage, event.between);

/** A pair's event that, accepted, leaves these hands held (`bonds` from the ones held before it). */
const bonding = (bonds: (stage: StageScene, pair: readonly [string, string]) => readonly HandHold[]) => (stage: StageScene, pair: readonly [string, string]): StageOutcome => {
  const outcome = paired(stage, pair);
  return 'problem' in outcome ? outcome : { ...outcome, bonds: bonds(stage, pair) };
};
// Holding hands persists until a release (or a new scene); a hug with someone else lets go of the hands it held.
const held = bonding(heldWith);
const released = bonding(heldWithout);
const hugged = bonding(heldAfterHug);

type Contacts = Pick<Required<StageChanges>, 'touch' | 'highFive' | 'holdHands' | 'release' | 'hug'>;
type Field = keyof Contacts;

const HANDLERS: { readonly [Name in Field]: (stage: StageScene, event: Contacts[Name]) => StageOutcome } = {
  touch: touched, highFive: pairOf, holdHands: (stage, event) => held(stage, event.between), release: released, hug: (stage, event) => hugged(stage, event.between),
};
// The touch first, then the pairs: a release before a new hold or a hug.
const ORDER: readonly Field[] = ['touch', 'highFive', 'release', 'holdHands', 'hug'];

// A character busy in the line's touch or high-five does not take hands in that line, nor hug in it while busy in
// those or holding hands (the frames skip them too).
const FREE: Readonly<Partial<Record<Field, (changes: StageChanges) => PairJson | undefined>>> = { holdHands: freeHoldHands, hug: freeHug };
const eventOf = <Name extends Field>(name: Name, changes: StageChanges): Contacts[Name] | undefined =>
  (FREE[name] ?? ((all: StageChanges) => all[name]))(changes) as Contacts[Name] | undefined;

function stepOf<Name extends Field>(name: Name, changes: StageChanges): StageStep[] {
  const event = eventOf(name, changes);
  if (event === undefined) return [];
  return [(stage) => HANDLERS[name](stage, event)];
}

/** One step per contact of the line (touch, high-five, holding hands, release, hug), in the fixed order. */
export const contactSteps = (changes: StageChanges): StageStep[] => ORDER.flatMap((name) => stepOf(name, changes));
