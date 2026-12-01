import { Box, type Rectangle } from '../../../domain/layout/Box.ts';
import { Boxes } from '../../../domain/layout/Boxes.ts';
import type { ContactWindow } from '../../../domain/stage/contactWindows.ts';
import type { Problem, LineRule, PlacedLine } from './CheckRule.ts';
import type { StageFacts } from './checkAnchors.ts';
import { FACE_ANCHORS, touchesOf } from './contactReachRules.ts';
import { bodyAt, contactRuns, type ContactRun } from './contactScene.ts';
import { runTextBoxesOf, type LayoutDependencies } from './layoutRule.ts';
import { lineAt } from './stageTracks.ts';
import { hiddenAllAlong } from '../../../domain/insert/insertTrack.ts';

const overlaps = (one: Rectangle, other: Rectangle): boolean =>
  one.x < other.x + other.width && other.x < one.x + one.width && one.y < other.y + other.height && other.y < one.y + one.height;

const coversMessage = (target: string): string => `o toque/abraço cobre o rosto de ${target}: use "with" (uma flor) ou afaste`;

/** The actor's head where its hand (or hug) is on the target (px, facing the window's way). */
const actorHead = (contact: ContactRun, window: ContactWindow): Rectangle | undefined =>
  bodyAt(contact, window.actor, { frame: window.reached, side: window.side })?.headBox;

/** Whether the actor's head lies on the target's face once the contact is there. */
function headOnFace(contact: ContactRun, window: ContactWindow): boolean {
  const [head, face] = [actorHead(contact, window), bodyAt(contact, window.target, { frame: window.reached })?.face];
  return head !== undefined && face !== undefined && overlaps(head, face);
}

/** An empty hand on a face anchor: the stage keeps the heads off the faces, so the hand stays short of it (W2). */
function bareOnFace(contact: ContactRun, window: ContactWindow): boolean {
  const touching = touchesOf(contact).find((each) => each.window === window);
  const faced = bodyAt(contact, window.target, { frame: window.reached })?.face !== undefined;
  return faced && touching !== undefined && touching.touch.with === undefined && FACE_ANCHORS.has(window.anchor);
}

const NEAR_FACES: ReadonlySet<string> = new Set(['tickle', 'poke', 'touch', 'pat', 'hug']);

/** W2 for the contacts: a touch or a hug whose actor's head lies on the target's face, or an empty hand sent to a face (not under a full-frame insert). */
export function faceProblems(contact: ContactRun): Problem[] {
  const windows = contact.frames.contacts().filter((window) => NEAR_FACES.has(window.kind) && !hiddenAllAlong(lineAt(contact.run, window.start)));
  return windows.filter((window) => headOnFace(contact, window) || bareOnFace(contact, window))
    .map((window) => ({ line: lineAt(contact.run, window.start).id(), message: coversMessage(window.target) }));
}

// A layout the domain refuses (too many characters) is already a layout error of the line: here it covers nothing.
function textsOr(dependencies: LayoutDependencies, placed: PlacedLine, contact: ContactRun): Boxes {
  try {
    return runTextBoxesOf(dependencies, placed, contact.run.lines[0]!);
  } catch {
    return Boxes.empty();
  }
}

/** W2 for the text: the caption, the HUD or a big text over a head where a touch or hug of the line is. */
export function contactTextCoverRule(dependencies: LayoutDependencies & StageFacts): LineRule {
  return (placed) => {
    if (hiddenAllAlong(placed.line)) return [];
    const contact = contactRuns(placed.project, dependencies).find(({ run }) => run.lines.includes(placed.line));
    const windows = contact?.frames.contacts().filter((window) => NEAR_FACES.has(window.kind) && lineAt(contact.run, window.start) === placed.line) ?? [];
    if (contact === undefined || windows.length === 0) return [];
    const texts = textsOr(dependencies, placed, contact);
    const heads = windows.flatMap((window) => {
      const head = actorHead(contact, window);
      return head === undefined ? [] : [Box.of(window.actor, head)];
    });
    return [...new Set(heads.flatMap((head) => texts.overlapping(head).map((text) => `${text.label} cobre o toque/abraço de ${head.label}: afaste ou mude a posição`)))];
  };
}
