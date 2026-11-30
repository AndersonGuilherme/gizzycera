import type { Rectangle } from '../../../domain/layout/Box.ts';
import { Box } from '../../../domain/layout/Box.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { Placement } from '../../../domain/scenario/Placement.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import type { FigureBody } from '../../../domain/stage/contactBodies.ts';
import type { ElementBox } from '../../../domain/stage/ElementBoxes.ts';
import { TIP } from '../../../domain/stage/ElementFacts.ts';
import { spotsOr } from './characterRules.ts';
import { checkBodies, plannedRun, type StageFacts } from './checkAnchors.ts';
import type { LineView } from './elementCoverRules.ts';

/** A head an element may be drawn over: whose, and its box. */
export type Head = Readonly<{ id: string; head: Box }>;
/** Whether an element drawn over a head covers it. */
export type Covers = (element: ElementBox, head: Head) => boolean;

type Judged = Readonly<{ project: Project; measured: LineView; facts: StageFacts }>;

// The eyes take this upper share of a face (eyes to mouth): a touching prop's tip on the nose stays under them.
const EYES = 0.4;

/** The anchor the element's holder touches `target` at with it, while it reaches (none: it is not touching with it). */
function touchedAnchor({ project, measured, facts }: Judged, element: ElementBox, target: string): string | undefined {
  const reaching = element.held && measured.view.reaches.some(({ character }) => character === element.holder);
  const windows = reaching ? plannedRun(project, measured.run, facts).contacts() : [];
  return windows.find((window) => window.actor === element.holder && window.target === target && window.with === element.id)?.anchor;
}

/** The target's body where it stands in the view (none without a body). */
function bodyIn({ project, measured, facts }: Judged, target: string): Readonly<{ body: FigureBody; shift: Point }> | undefined {
  const { run, view } = measured;
  const spot = spotsOr(() => Placement.for(run.base.characters, project.aspect(), run.base.together)).find(({ character }) => character === target);
  const body = checkBodies(project, run.base, facts.rigs)(target, { pose: 'neutral' });
  if (spot === undefined || body === undefined) return undefined;
  const feet = view.shifts.find(({ character }) => character === target)?.feet ?? spot;
  return { body, shift: { x: feet.x - spot.x, y: feet.y - spot.y } };
}

const moved = (box: Rectangle, by: Point): Rectangle => ({ ...box, x: box.x + by.x, y: box.y + by.y });

/** What the touching prop covers: its head (from its tip to the top of its drawing) around the touched anchor. */
function tipBox(judged: Judged, element: ElementBox, at: Point): Rectangle | undefined {
  const placed = judged.measured.view.props.find(({ id }) => id === element.id);
  const facts = placed && judged.facts.library.prop(placed.prop);
  const tip = facts?.anchors[TIP];
  if (placed === undefined || tip === undefined) return undefined;
  const half = ((tip.y - facts!.viewBox.y) * placed.height) / facts!.viewBox.height;
  return { x: at.x - half, y: at.y - half, width: 2 * half, height: 2 * half };
}

/** Whether a prop touching `target` at `anchor` lies on its eyes (a body without a face or a prop without a tip: no). */
function onEyes(judged: Judged, element: ElementBox, touched: Readonly<{ id: string; anchor: string }>): boolean {
  const found = bodyIn(judged, touched.id);
  const [face, at] = [found?.body.face, found?.body.anchor(touched.anchor as Parameters<FigureBody['anchor']>[0])];
  const head = at && tipBox(judged, element, { x: at.x + found!.shift.x, y: at.y + found!.shift.y });
  if (face === undefined || head === undefined) return false;
  return Box.of('olhos', moved({ ...face, height: face.height * EYES }, found!.shift)).overlaps(Box.of(element.box.label, head));
}

/**
 * W2 with the touch's own prop: a prop touching by its tip may lie on the touched one's nose and mouth (the gesture), not
 * on its eyes; anything else covers a head it overlaps.
 */
export function touchCovers(judged: Judged): Covers {
  return (element, { id, head }) => {
    const anchor = touchedAnchor(judged, element, id);
    return anchor === undefined ? head.overlaps(element.box) : onEyes(judged, element, { id, anchor });
  };
}
