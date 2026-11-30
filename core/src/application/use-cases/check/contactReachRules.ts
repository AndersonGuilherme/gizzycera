import type { BodyAnchor } from '../../../domain/character/BodyAnchors.ts';
import { REACH_SHARE } from '../../../domain/character/ReachSolver.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import { TOUCH_KINDS, type StageChanges, type TouchJson } from '../../../domain/script/StageElements.ts';
import { flanked, nearShoulder } from '../../../domain/stage/contactReach.ts';
import type { ContactWindow } from '../../../domain/stage/contactWindows.ts';
import type { ArmSpan, FigureBody } from '../../../domain/stage/contactBodies.ts';
import { GRIP, TIP, type PropFacts } from '../../../domain/stage/ElementFacts.ts';
import type { StageFacts } from './checkAnchors.ts';
import { bodyAt, clamped, type ContactRun } from './contactScene.ts';

/** A touch window and the touch event that planned it. */
export type Touching = Readonly<{ window: ContactWindow; touch: TouchJson }>;

const isTouch = (window: ContactWindow): boolean => (TOUCH_KINDS as readonly string[]).includes(window.kind);

/** Each touch window of the run with its event (the line's or beat's touch at the frame it starts). */
export function touchesOf(contact: ContactRun): Touching[] {
  return contact.frames.contacts().filter(isTouch).flatMap((window) => {
    const event = contact.run.events.find(({ frame, changes }) => frame === window.start && (changes as StageChanges).touch?.by === window.actor);
    const touch = (event?.changes as StageChanges | undefined)?.touch;
    return touch === undefined ? [] : [{ window, touch }];
  });
}

// The anchors on a face: an empty hand there would bring the heads over the faces, so the stage keeps it short (W2).
export const FACE_ANCHORS: ReadonlySet<BodyAnchor> = new Set(['nose', 'cheek-left', 'cheek-right']);
// A prop's tip this share of the target's head away from the anchor still touches it (its petals lie on the nose).
const TOUCHING = 0.1;

/** Where the touch lands on a target's body (px), as the stage aims it: a tickle or poke at the belly on the near flank. */
function landing(contact: ContactRun, { window, touch }: Touching, target: FigureBody): Point | undefined {
  const point = target.anchor(window.anchor);
  const from = contact.frames.feet(window.reached).get(window.actor)?.x ?? point?.x;
  return point && flanked(point, target, { anchor: window.anchor, kind: touch.kind, from: from! });
}

/** The actor's reaching arm once the hand is there (px). */
const spanOf = (contact: ContactRun, { window }: Touching): ArmSpan | undefined =>
  bodyAt(contact, window.actor, { frame: window.reached, side: window.side })?.arms?.[window.arm];

/** Where the touch lands on the target (px) when the hand is there, and the actor's arm; none for an extra. */
function reachOf(contact: ContactRun, touching: Touching): Readonly<{ span: ArmSpan; target: FigureBody; at: Point }> | undefined {
  const [span, target] = [spanOf(contact, touching), bodyAt(contact, touching.window.target, { frame: touching.window.reached })];
  const at = target && landing(contact, touching, target);
  return span && target && at && { span, target, at };
}

/** How long a prop is from its grip to its tip, in its view box's heights; 0 without both. */
function tipShare(prop: PropFacts | undefined): number {
  const [grip, tip] = [prop?.anchors[GRIP], prop?.anchors[TIP]];
  return grip === undefined || tip === undefined ? 0 : Math.hypot(tip.x - grip.x, tip.y - grip.y) / prop!.viewBox.height;
}

/** How long the held prop is from its grip to its tip as drawn (px). */
function tipLength(contact: ContactRun, facts: StageFacts, touching: Touching): number {
  const placed = contact.frames.at(touching.window.reached).props.find((prop) => prop.id === touching.touch.with);
  return placed === undefined ? 0 : tipShare(facts.library.prop(placed.prop)) * placed.height;
}

const away = (from: Point, to: Point): number => Math.hypot(to.x - from.x, to.y - from.y);

/** Whether the touch falls short: its arm clamps, and a held prop's tip does not make up for it. */
function short(contact: ContactRun, facts: StageFacts, touching: Touching): boolean {
  if (!clamped(contact, touching.window)) return false;
  if (touching.touch.with === undefined) return true;
  const reach = reachOf(contact, touching);
  if (reach === undefined) return false;
  return away(reach.span.shoulder, reach.at) - reach.span.length - tipLength(contact, facts, touching) > TOUCHING * reach.target.head;
}

/** Whether the touch's own `at` is out of reach whatever the distance: above or below what the shoulder reaches. */
function outOfReach(contact: ContactRun, touching: Touching): boolean {
  const reach = reachOf(contact, touching);
  return touching.touch.at === touching.window.anchor && reach !== undefined && Math.abs(reach.at.y - reach.span.shoulder.y) > REACH_SHARE * reach.span.length;
}

/** What the actor reaches instead: the target's near shoulder (an animal: its back). */
function fallbackOf(contact: ContactRun, { window }: Touching): BodyAnchor {
  const target = bodyAt(contact, window.target, { frame: window.reached });
  const feet = contact.frames.feet(window.reached).get(window.actor);
  return target?.arms === undefined || feet === undefined ? 'back' : nearShoulder(target, feet);
}

/** Touches the stage keeps short, but an empty hand on a face (the face rule says why): an explicit anchor out of reach is an error, else a warning. */
export function shortTouches(contact: ContactRun, facts: StageFacts): Readonly<{ errors: Touching[]; warnings: Touching[] }> {
  const faced = (touching: Touching) => touching.touch.with === undefined && FACE_ANCHORS.has(touching.window.anchor);
  const shorts = touchesOf(contact).filter((touching) => !faced(touching) && short(contact, facts, touching));
  const errors = shorts.filter((touching) => outOfReach(contact, touching));
  return { errors, warnings: shorts.filter((touching) => !errors.includes(touching)) };
}

export const unreachedMessage = (contact: ContactRun, touching: Touching): string =>
  `${touching.window.actor} não alcança "${touching.window.anchor}" de ${touching.window.target}: use "at": "${fallbackOf(contact, touching)}" ou um alvo menor`;

/** A touch kept short, with what fixes it: a prop to touch with (when it has none), another anchor, an earlier start. */
export const shortMessage = ({ window, touch }: Touching): string =>
  `${window.actor} não alcança "${window.anchor}" de ${window.target} dali: use ${touch.with === undefined ? '"with" (uma flor), ' : ''}outro "at" ou comece antes`;

/** Held hands the stage keeps apart (taken while walking, too far for the arms): the first window of each pair. */
export function apartHolds(contact: ContactRun): ContactWindow[] {
  const apart = contact.frames.contacts().filter((window) => window.kind === 'hold-hands' && clamped(contact, window));
  const keyOf = (window: ContactWindow) => [window.actor, window.target].sort().join();
  return apart.filter((window, index) => apart.findIndex((other) => keyOf(other) === keyOf(window)) === index);
}

export const apartMessage = ({ actor, target }: ContactWindow): string => `${actor} e ${target} não alcançam as mãos andando: aproxime os dois antes de dar as mãos`;
