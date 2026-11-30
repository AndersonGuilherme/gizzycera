import type { GiveJson, HoldJson, OpenJson, PointJson, StageChanges, StageLight, ThrowJson, WindJson } from '../script/StageElements.ts';
import type { Point } from '../script/SceneElements.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import { kindIn, notOnStage, omitted, propIn, withProp } from './elementList.ts';
import type { ElementKind, StageOutcome, StageScene, StageStep } from './elementList.ts';
import { groundShare, landedAt, landingOf, placed, spotOf } from './stagePlaces.ts';

// How far ahead of the thrower a throw with no target lands, in frame widths.
const THROW_REACH = 0.25;

export type Wanted = readonly [id: string, kind?: ElementKind];

/** The first id that is not on stage (as the kind it must be), if any. */
export function missingOf(stage: StageScene, wanted: readonly Wanted[]): string | undefined {
  const found = ([id, kind]: Wanted): boolean => {
    const actual = kindIn(stage.scene, id);
    return actual !== undefined && (kind === undefined || actual === kind);
  };
  return wanted.find((item) => !found(item))?.[0];
}

function hold(stage: StageScene, event: HoldJson): StageOutcome {
  const missing = missingOf(stage, [[event.character, 'character'], [event.prop, 'prop']]);
  if (missing !== undefined) return notOnStage(missing);
  return placed(stage, { id: event.prop, kind: 'prop' }, { at: { of: event.character, anchor: 'hand' } });
}

function give(stage: StageScene, event: GiveJson): StageOutcome {
  const missing = missingOf(stage, [[event.from], [event.to], [event.prop, 'prop']]);
  if (missing !== undefined) return notOnStage(missing);
  if (propIn(stage.scene, event.prop)?.at?.of !== event.from) return { problem: `"${event.prop}" não está com ${event.from}` };
  return placed(stage, { id: event.prop, kind: 'prop' }, { at: { of: event.to } });
}

/** On the ground, a reach ahead of the thrower, on the side the thrower faces. */
function aheadOf(stage: StageScene, character: string): Point {
  const spot = spotOf(stage, character)!;
  return { x: ElementPlacement.placeOf(spot, stage.aspect).x + spot.side * THROW_REACH, y: groundShare(stage) };
}

function thrown(stage: StageScene, event: ThrowJson): StageOutcome {
  const missing = missingOf(stage, [[event.character, 'character'], [event.prop, 'prop']]);
  if (missing !== undefined) return notOnStage(missing);
  const prop = { id: event.prop, kind: 'prop' } as const;
  if (event.to !== undefined) return landedAt(stage, prop, event.to);
  return placed(stage, prop, { position: aheadOf(stage, event.character) });
}

function opened(stage: StageScene, event: OpenJson): StageOutcome {
  if (missingOf(stage, [[event.prop, 'prop']]) !== undefined) return notOnStage(event.prop);
  return { scene: withProp(stage.scene, event.prop, (prop) => ({ ...prop, open: !event.closed })) };
}

/** Pointing changes no state; its ids must still be on stage. */
function pointed(stage: StageScene, event: PointJson): StageOutcome {
  if (missingOf(stage, [[event.character, 'character']]) !== undefined) return notOnStage(event.character);
  if (landingOf(stage, event.at) === undefined) return notOnStage(event.at as string);
  return { scene: stage.scene };
}

const lit = (stage: StageScene, lights: StageLight): StageOutcome => ({ scene: { ...stage.scene, lights } });

const blown = (stage: StageScene, wind: WindJson): StageOutcome =>
  ({ scene: wind.strength <= 0 ? omitted(stage.scene, 'wind') : { ...stage.scene, wind } });

type Interactions = Pick<Required<StageChanges>, 'hold' | 'give' | 'throw' | 'open' | 'point' | 'lights' | 'wind'>;
type Field = keyof Interactions;

const HANDLERS: { readonly [Name in Field]: (stage: StageScene, event: Interactions[Name]) => StageOutcome } = {
  hold, give, throw: thrown, open: opened, point: pointed, lights: lit, wind: blown,
};
// Hand-offs first (hold, then give, then throw), then the reactions.
const ORDER: readonly Field[] = ['hold', 'give', 'throw', 'open', 'point', 'lights', 'wind'];

function stepOf<Name extends Field>(name: Name, changes: StageChanges): StageStep[] {
  const event = changes[name] as Interactions[Name] | undefined;
  if (event === undefined) return [];
  return [(stage) => HANDLERS[name](stage, event)];
}

/** One step per interaction and reaction of the line, in the fixed order. */
export const interactionSteps = (changes: StageChanges): StageStep[] => ORDER.flatMap((name) => stepOf(name, changes));
