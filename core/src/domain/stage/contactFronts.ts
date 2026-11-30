import type { ContactWindow } from './contactWindows.ts';
import { propIn, type StageScene } from './elementList.ts';
import { anchorName } from './stagePixels.ts';
import type { FrontArm, PlacedProp } from './StageView.ts';

/** The props `character` holds in its hand now: on its hand anchor, or easing into the hand that takes them. */
function inHand(stage: StageScene, props: readonly PlacedProp[], character: string): string[] {
  const handHeld = (prop: PlacedProp) => prop.moving || anchorName(propIn(stage.scene, prop.id)?.at?.anchor) === 'hand';
  return props.filter((prop) => prop.heldBy === character && handHeld(prop)).map(({ id }) => id);
}

/**
 * The run's touching characters, one each (its last contact's arm and target), with what their reaching hand holds at
 * this frame (`stage` and `props` as drawn now).
 */
export function frontsOf(contacts: readonly ContactWindow[], stage: StageScene, props: readonly PlacedProp[]): FrontArm[] {
  const last = new Map(contacts.map((window) => [window.actor, window]));
  return [...last.values()].map(({ actor, arm, target }) => ({ character: actor, arm, target, hand: inHand(stage, props, actor) }));
}
