import { ArmGeometry } from '../../../domain/character/ArmGeometry.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { TOUCH_KINDS, type StageChanges } from '../../../domain/script/StageElements.ts';
import type { ContactWindow } from '../../../domain/stage/contactWindows.ts';
import { FPS } from '../../../domain/stage/stageFlight.ts';
import type { Problem, ProjectRule } from './CheckRule.ts';
import type { StageFacts } from './checkAnchors.ts';
import { faceProblems } from './contactFaceRules.ts';
import { apartHolds, apartMessage, shortMessage, shortTouches, unreachedMessage } from './contactReachRules.ts';
import { contactRuns, type ContactRun } from './contactScene.ts';
import { verticalErrors, verticalWarnings } from './contactVerticalRules.ts';
import { lineAt } from './stageTracks.ts';

type RunProblems = (contact: ContactRun, facts: StageFacts) => Problem[];

/** A problem of the line on screen at a run frame. */
export const problemAt = (contact: ContactRun, frame: number, message: string): Problem => ({ line: lineAt(contact.run, frame).id(), message });

const unreached: RunProblems = (contact, facts) => shortTouches(contact, facts).errors.map((touching) => problemAt(contact, touching.window.start, unreachedMessage(contact, touching)));

/** A reach or a hold with the facing hand while it holds a prop (other than the one it touches with). */
const busyHands: RunProblems = (contact) => contact.frames.contacts().filter((window) => window.arm === 'right' && window.hug === undefined).flatMap((window) => {
  const held = contact.frames.at(window.start).props.filter((prop) => prop.heldBy === window.actor && prop.id !== window.with);
  return held.map((prop) => problemAt(contact, window.start, `${window.actor} já está segurando "${prop.id}" com essa mão`));
});

/** A contact that starts while its actor hugs. */
const hugging: RunProblems = (contact) => {
  const windows = contact.frames.contacts();
  const hugs = windows.filter(({ kind }) => kind === 'hug');
  const busy = windows.filter((window) => window.kind !== 'hug' && hugs.some((hug) => hug.actor === window.actor && hug.start <= window.start && window.start <= hug.end));
  return busy.map((window) => problemAt(contact, window.start, `${window.actor} já está abraçando`));
};

const SHORT = 'sobra menos de 0.8 s de toque nesta fala: comece numa fala ou batida anterior';
const LEAST = 0.8 * FPS;
// A contact with fewer run frames left than this is dropped by the stage (`contactWindows`).
const ROOM = 4;
const LASTING: ReadonlySet<string> = new Set([...TOUCH_KINDS, 'hug']);
const CONTACT_FIELDS = ['touch', 'highFive', 'holdHands', 'hug'] as const;

/** Touches and hugs on their target less than 0.8 s, and contacts too near the run's end to plan. */
const shortTimes: RunProblems = (contact) => {
  const shorts = contact.frames.contacts().filter((window) => LASTING.has(window.kind) && window.end - window.reached < LEAST);
  const runEnd = contact.run.ends.at(-1) ?? 0;
  const late = contact.run.events.filter(({ frame, changes }) => runEnd - frame < ROOM && CONTACT_FIELDS.some((field) => (changes as StageChanges)[field] !== undefined));
  return [...shorts.map(({ start }) => start), ...late.map(({ frame }) => frame)].map((frame) => problemAt(contact, frame, SHORT));
};

const clampedTouches: RunProblems = (contact, facts) => shortTouches(contact, facts).warnings.map((touching) => problemAt(contact, touching.window.start, shortMessage(touching)));
const apart: RunProblems = (contact) => apartHolds(contact).map((window) => problemAt(contact, window.start, apartMessage(window)));

/** Whether a pose moves the arm on that side away from how it hangs. */
const usesArm = (pose: Parameters<typeof ArmGeometry.for>[0], window: ContactWindow): boolean =>
  JSON.stringify(ArmGeometry.for(pose)[window.arm]) !== JSON.stringify(ArmGeometry.for('neutral')[window.arm]);

/** A speaker's pose that moves the arm holding someone's hand while the line is said: the hold keeps the arm. */
const heldPoses: RunProblems = (contact) => contact.run.lines.flatMap((line, index) => {
  const [pose, speaker] = [line.pose(), line.speaker().text()];
  const [from, to] = [contact.run.ends[index - 1] ?? 0, contact.run.ends[index]!];
  const holding = contact.frames.contacts().filter((window) => window.kind === 'hold-hands' && window.actor === speaker && window.start < to && window.end >= from);
  if (pose === undefined || !holding.some((window) => usesArm(pose, window))) return [];
  return [{ line: line.id(), message: `a pose "${pose}" usa a mão dada: o braço continua segurando` }];
});

const ERRORS: readonly RunProblems[] = [unreached, busyHands, hugging];
const WARNINGS: readonly RunProblems[] = [shortTimes, clampedTouches, apart, heldPoses, faceProblems];

function gathered(project: Project, facts: StageFacts, rules: readonly RunProblems[]): Problem[] {
  const problems = contactRuns(project, facts).flatMap((contact) => rules.flatMap((rule) => rule(contact, facts)));
  const keys = problems.map(({ line, message }) => `${line}\n${message}`);
  return problems.filter((_problem, index) => keys.indexOf(keys[index]!) === index);
}

/** The errors the planned contacts show: an anchor out of reach whatever the distance, a busy hand, a touch while hugging; 9:16 pairs not side by side. */
export const contactTimingErrors = (facts: StageFacts): ProjectRule => (project) => [...gathered(project, facts, ERRORS), ...verticalErrors(project)];

/**
 * The warnings the planned contacts show: little touch left in the line, a reach the stage clamps, hands too far to hold
 * while walking, a pose with a held arm, a touch or hug over a face; in 9:16 a pair placed over the caption.
 */
export const contactTimingWarnings = (facts: StageFacts): ProjectRule => (project) => [...gathered(project, facts, WARNINGS), ...verticalWarnings(project)];
