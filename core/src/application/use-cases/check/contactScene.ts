import type { Project } from '../../../domain/project/Project.ts';
import { Placement, type Spot } from '../../../domain/scenario/Placement.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import { movedBody, type FigureBody } from '../../../domain/stage/contactBodies.ts';
import type { ContactWindow } from '../../../domain/stage/contactWindows.ts';
import type { StageFrames } from '../../../domain/stage/StageFrames.ts';
import { spotsOr } from './characterRules.ts';
import { checkBodies, plannedRun, type StageFacts } from './checkAnchors.ts';
import { estimatedRuns, type EstimatedRun } from './stageTracks.ts';

/** A scene run as the contact rules read it: planned as the renderer plans it, its spots and its characters' bodies. */
export type ContactRun = Readonly<{
  run: EstimatedRun;
  frames: StageFrames;
  spots: ReadonlyMap<string, Spot>;
  bodyOf: (character: string, side?: -1 | 1) => FigureBody | undefined;
}>;

function contactRunOf(project: Project, run: EstimatedRun, facts: StageFacts): ContactRun {
  const spots = spotsOr(() => Placement.for(run.base.characters, project.aspect(), run.base.together));
  const bodies = checkBodies(project, run.base, facts.rigs);
  const bodyOf = (character: string, side?: -1 | 1) => bodies(character, { pose: 'neutral', ...(side && { side }) });
  return { run, frames: plannedRun(project, run, facts), spots: new Map(spots.map((spot) => [spot.character, spot])), bodyOf };
}

/** The project's scene runs, each planned with the check's anchors and bodies. */
export const contactRuns = (project: Project, facts: StageFacts): ContactRun[] => estimatedRuns(project).map((run) => contactRunOf(project, run, facts));

/** A character's body at `frame` facing `side` (px): its body on its spot, moved to where its feet are then. */
export function bodyAt(contact: ContactRun, character: string, at: Readonly<{ frame: number; side?: -1 | 1 }>): FigureBody | undefined {
  const [spot, feet] = [contact.spots.get(character), contact.frames.feet(at.frame).get(character)];
  const body = contact.bodyOf(character, at.side);
  return body && spot && feet && movedBody(body, { x: feet.x - spot.x, y: feet.y - spot.y });
}

/** Where the window's reaching hand aims once it is there (px), from the stage's own arm override; none for a fixed pose. */
function aimOf({ frames }: ContactRun, window: ContactWindow): Point | undefined {
  const reach = frames.at(window.reached).reaches.find(({ character }) => character === window.actor);
  const arm = reach?.arms.find((override) => override.arm === window.arm);
  const feet = frames.feet(window.reached).get(window.actor);
  return arm && 'toward' in arm && feet ? { x: feet.x + arm.toward.x, y: feet.y + arm.toward.y } : undefined;
}

// How close to the whole arm an aim counts as clamped (px): the stage stops an arm at its length.
const CLAMPED = 0.5;

/** Whether the window's arm stops short of its target: its aim at the arm's full length from the shoulder. */
export function clamped(contact: ContactRun, window: ContactWindow): boolean {
  const aim = aimOf(contact, window);
  const span = bodyAt(contact, window.actor, { frame: window.reached, side: window.side })?.arms?.[window.arm];
  return aim !== undefined && span !== undefined && Math.hypot(aim.x - span.shoulder.x, aim.y - span.shoulder.y) >= span.length - CLAMPED;
}
