import { sided, type ArmSide, type RigBody } from '../../../domain/character/BodyAnchors.ts';
import { armLength } from '../../../domain/character/ReachSolver.ts';
import type { Pose } from '../../../domain/cast/PoseAndExpression.ts';
import type { Problem } from './CheckRule.ts';
import type { StageFacts } from './checkAnchors.ts';
import { memberOf } from './contactFacts.ts';
import type { ContactRun } from './contactScene.ts';
import type { ContactWindow } from '../../../domain/stage/contactWindows.ts';
import { posesOf } from './heldPropRules.ts';

// A hand the pose moves less than this share of the arm still hangs (a lia's `think` barely shifts her far hand).
const MOVED = 0.25;

/** The rig body of a cast member (none: not cast, no rig, or no body). */
function bodyOf(contact: ContactRun, facts: StageFacts, id: string): RigBody | undefined {
  const member = memberOf(contact.project, id);
  const rig = member?.rig();
  return rig === undefined ? undefined : facts.rigs.body(rig, member!.parameters());
}

/** How far (rig units) `pose` takes the hand on `arm` from where it hangs; 0 when either is unknown. */
function handShift(body: RigBody, arm: ArmSide, pose: Pose): number {
  const hand = sided('hand', arm);
  const [moved, rest] = [body.anchors(pose)[hand], body.anchors('neutral')[hand]];
  return moved === undefined || rest === undefined ? 0 : Math.hypot(moved.x - rest.x, moved.y - rest.y);
}

/** Whether `pose` takes the character's hand on `arm` away from where it hangs, on its own rig. */
function usesArm(contact: ContactRun, facts: StageFacts, held: Readonly<{ actor: string; arm: ArmSide; pose: Pose }>): boolean {
  const body = bodyOf(contact, facts, held.actor);
  const chain = body?.arms?.[held.arm];
  return body !== undefined && chain !== undefined && handShift(body, held.arm, held.pose) > MOVED * armLength(chain);
}

/** The arms a hold uses over frames `from..to`: its own, and the other one while its actor walks away from the partner. */
function armsDuring(window: ContactWindow, from: number, to: number): ArmSide[] {
  const still = (window.walks ?? []).filter((walk) => walk.from <= from && walk.to >= to && walk.side !== window.side).length === 0;
  const away = (window.walks ?? []).some((walk) => walk.from < to && walk.to > from && walk.side !== window.side);
  const other: ArmSide = window.arm === 'right' ? 'left' : 'right';
  return [...(still ? [window.arm] : []), ...(away ? [other] : [])];
}

/**
 * A pose of the line (the speaker's and its beats', a listener's reaction) that moves an arm holding someone's hand while
 * the line is said: the hold keeps the arm (a warning).
 */
export function heldPoses(contact: ContactRun, facts: StageFacts): Problem[] {
  const holds = contact.frames.contacts().filter(({ kind }) => kind === 'hold-hands');
  return contact.run.lines.flatMap((line, index) => {
    const [from, to] = [contact.run.ends[index - 1] ?? 0, contact.run.ends[index]!];
    const during = holds.filter((window) => window.start < to && window.end >= from);
    const used = during.flatMap((window) => posesOf(line, window.actor).filter((pose) =>
      armsDuring(window, from, to).some((arm) => usesArm(contact, facts, { actor: window.actor, arm, pose }))));
    return [...new Set(used)].map((pose) => ({ line: line.id(), message: `a pose "${pose}" usa a mão dada: o braço continua segurando` }));
  });
}
