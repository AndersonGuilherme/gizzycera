import type { Hand } from '../character/ArmGeometry.ts';
import type { ArmOverride } from '../character/ArmOverride.ts';
import { overlayAt, reachBlend } from './contactMotion.ts';
import { targetBody } from './contactReach.ts';
import type { ContactKind, ContactWindow } from './contactWindows.ts';
import type { Posture, Postures } from './Postures.ts';
import { FPS } from './stageFlight.ts';
import type { Moment } from './stageLayout.ts';
import type { CharacterReach } from './StageView.ts';
import type { Point } from '../script/SceneElements.ts';

// The hand shape of each contact; one holding a prop grips it.
const HANDS: Readonly<Record<ContactKind, Hand>> = { tickle: 'open', poke: 'index', touch: 'open', pat: 'open', 'high-five': 'open', 'hold-hands': 'fist', hug: 'open' };

/** The target's anchor as drawn now (px), and its head's width. */
function aimOf(window: ContactWindow, moment: Moment, postures: Postures): Readonly<{ anchor: Point; head: number }> | undefined {
  const found = targetBody(moment, window.target, postures.at(window.target, moment.frame));
  const anchor = found?.body.anchor(window.anchor);
  return found && anchor && { anchor: { x: anchor.x + found.shift.x, y: anchor.y + found.shift.y }, head: found.body.head };
}

/**
 * The actor's arm in one frame of a contact: toward the target's anchor as drawn now (its base anchor where its feet are)
 * from the actor's feet, eased by `reachBlend`, with the contact's overlay on top (a pat lifts the hand by a share of
 * the target's head). `follow` is the target: the drawing adds its body's motion (breathing, a bob) to the aim.
 */
export function contactArm(window: ContactWindow, moment: Moment, postures: Postures): ArmOverride | undefined {
  const { frame } = moment;
  const feet = moment.feet.get(window.actor)?.feet;
  const point = feet && aimOf(window, moment, postures);
  if (feet === undefined || point === undefined) return undefined;
  const { wrist, extend, lift } = overlayAt(window.kind, (frame - window.reached) / FPS);
  const toward = { x: point.anchor.x - feet.x, y: point.anchor.y - feet.y - lift * point.head };
  const hand = window.with === undefined ? HANDS[window.kind] : 'fist';
  return { arm: window.arm, blend: reachBlend(window, frame), hand, wrist, toward, extend, follow: window.target };
}

const armsOf = (windows: readonly ContactWindow[], moment: Moment, postures: Postures): ArmOverride[] =>
  windows.flatMap((window) => contactArm(window, moment, postures) ?? []);

/** Every character a contact takes the arms of at the moment's frame: its arms and the side it faces toward its target. */
export function contactReaches(moment: Moment, postures: Postures): CharacterReach[] {
  const windows = postures.contactsAt(moment.frame);
  const actors = [...new Set(windows.map(({ actor }) => actor))];
  return actors.flatMap((character) => {
    const own = windows.filter(({ actor }) => actor === character);
    const arms = armsOf(own, moment, postures);
    const side = own.filter((window) => window.side !== undefined).at(-1)?.side;
    return arms.length === 0 ? [] : [{ character, arms, ...(side && { side }) }];
  });
}

/** A character's posture at the moment's frame with the arms its contacts reach with (none: its posture as it is). */
export function contactPosture(moment: Moment, postures: Postures, character: string): Posture {
  const posture = postures.at(character, moment.frame);
  const own = postures.contactsAt(moment.frame).filter(({ actor }) => actor === character);
  const arms = armsOf(own, moment, postures);
  return arms.length === 0 ? posture : { ...posture, arms };
}
