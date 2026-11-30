import { GRIP } from '../../../../domain/stage/ElementFacts.ts';
import { PropFrame } from '../../../../domain/stage/PropFrame.ts';
import type { Point } from '../../../../domain/script/SceneElements.ts';
import type { PlacedProp, StageView } from '../../../../domain/stage/StageView.ts';
import { propAsset } from '../../../props/propLibrary.ts';
import type { DrawnFigure } from './stageFigures.ts';
import { drawnMotion, followedToward, type DrawnMotion } from './stageReaches.ts';

type Follow = Readonly<{ own: DrawnMotion; target?: DrawnMotion }>;

/** The arm a figure reaches with that follows a target's body, and both bodies' motion as drawn; none when it reaches no one. */
function followOf(figure: DrawnFigure, figures: readonly DrawnFigure[], view: StageView): Follow | undefined {
  const reach = view.reaches.find(({ character }) => character === figure.spot.character);
  const follow = reach?.arms.find((arm) => arm.follow !== undefined)?.follow;
  const own = follow === undefined ? undefined : drawnMotion(figure, true);
  const target = figures.find(({ spot }) => spot.character === follow);
  return own && { own, target: target && drawnMotion(target, false) };
}

/** How far a prop's grip moves (px) to stay in a hand the drawing aims at the target as drawn (`followedToward`). */
function gripShift(prop: PlacedProp, follow: Follow): Point | undefined {
  const facts = propAsset(prop.prop);
  const grip = facts?.anchors[GRIP];
  if (facts === undefined || grip === undefined) return undefined;
  const at = PropFrame.of(facts).pointFor(prop.ground, prop.height, grip);
  const toward = followedToward({ x: at.x - follow.own.feet.x, y: at.y - follow.own.feet.y }, follow.own, follow.target);
  return { x: follow.own.feet.x + toward.x - at.x, y: follow.own.feet.y + toward.y - at.y };
}

function shiftsOf(figure: DrawnFigure, figures: readonly DrawnFigure[], view: StageView): (readonly [string, Point])[] {
  const follow = figure.touches && followOf(figure, figures, view);
  if (follow === undefined) return [];
  const held = view.props.filter(({ id }) => figure.touches!.hand.includes(id));
  return held.flatMap((prop) => {
    const shift = gripShift(prop, follow);
    return shift === undefined ? [] : [[prop.id, shift] as const];
  });
}

/**
 * The view with each prop in a reaching hand moved as that hand is drawn: the arm aims at the target as drawn (its
 * breathing, its giggle), so what the hand holds goes along (a flower stays on the nose it tickles). The prop is still
 * drawn inside its holder's body motion, which `followedToward` takes off. Without reaches, the view itself.
 */
export function reachedProps(view: StageView, figures: readonly DrawnFigure[]): StageView {
  const shifts = new Map(figures.flatMap((figure) => shiftsOf(figure, figures, view)));
  if (shifts.size === 0) return view;
  const moved = (prop: PlacedProp, shift: Point): PlacedProp => ({ ...prop, ground: { x: prop.ground.x + shift.x, y: prop.ground.y + shift.y } });
  return { ...view, props: view.props.map((prop) => (shifts.has(prop.id) ? moved(prop, shifts.get(prop.id)!) : prop)) };
}
