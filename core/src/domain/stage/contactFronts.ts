import { carryingArm } from './carryingArm.ts';
import { REACH_FRAMES } from './contactMotion.ts';
import type { ContactWindow } from './contactWindows.ts';
import { phased } from './holdWindows.ts';
import { propIn, type StageScene } from './elementList.ts';
import { anchorName } from './stagePixels.ts';
import type { FrontArm, PlacedProp } from './StageView.ts';

/** The props `character` holds in its hand now: on its hand anchor, or easing into the hand that takes them. */
function inHand(stage: StageScene, props: readonly PlacedProp[], character: string): string[] {
  const handHeld = (prop: PlacedProp) => prop.moving || anchorName(propIn(stage.scene, prop.id)?.at?.anchor) === 'hand';
  return props.filter((prop) => prop.heldBy === character && handHeld(prop)).map(({ id }) => id);
}

/** Whether the window's hand is on or easing at `frame`. */
const active = (window: ContactWindow, frame: number): boolean => window.start <= frame && frame < window.end + (window.rise ?? REACH_FRAMES);

/** The actor's window at `frame`: the one active then, else the last that ended, else the next one. */
function currentOf(windows: readonly ContactWindow[], frame: number): ContactWindow {
  const ended = windows.filter((window) => window.start <= frame);
  return windows.filter((window) => active(window, frame)).at(-1) ?? ended.at(-1) ?? windows[0]!;
}

/**
 * The run's touching characters, one each (the arm and target of its contact at this frame: `currentOf`, as it is then),
 * with what their reaching hand holds (`stage` and `props` as drawn now): nothing while what they hold is in the far
 * hand (the facing one holds hands). A hug is layered apart (`StageView.front`): both its arms go with the body.
 */
export function frontsOf(contacts: readonly ContactWindow[], frame: number, drawn: Readonly<{ stage: StageScene; props: readonly PlacedProp[] }>): FrontArm[] {
  const reaching = contacts.filter(({ hug }) => hug === undefined);
  const shown = contacts.filter((window) => active(window, frame)).map((window) => phased(window, frame));
  const actors = [...new Set(reaching.map(({ actor }) => actor))];
  return actors.map((actor) => {
    const { arm, target } = phased(currentOf(reaching.filter((window) => window.actor === actor), frame), frame);
    const carry = carryingArm(shown, actor);
    return { character: actor, arm, target, hand: carry === 'right' || carry === arm ? inHand(drawn.stage, drawn.props, actor) : [] };
  });
}
