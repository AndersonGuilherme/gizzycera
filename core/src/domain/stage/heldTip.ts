import type { Point } from '../script/SceneElements.ts';
import type { PropInScene } from '../script/StageElements.ts';
import { GRIP, TIP, type PropFacts } from './ElementFacts.ts';
import { propIn } from './elementList.ts';
import { PropFrame } from './PropFrame.ts';
import { PropMotions } from './PropMotions.ts';
import { propMoment } from './propMoment.ts';
import type { Moment } from './stageLayout.ts';
import { propHeight, type Where } from './stagePixels.ts';
import { propLook } from './stagePlaced.ts';
import { blowingAt, windAt } from './stageRamps.ts';

/** How a held prop is drawn: the way its holder faces (it mirrors around its grip) and its lean (degrees, around its pivot). */
export type HeldWay = Readonly<{ side: -1 | 1; lean: number }>;

const UPRIGHT: HeldWay = { side: 1, lean: 0 };

function turned(vector: Point, degrees: number): Point {
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return { x: vector.x * cos - vector.y * sin, y: vector.x * sin + vector.y * cos };
}

/** A prop's grip and tip (view box units); none unless it has both. */
function endsOf(facts: PropFacts): Readonly<{ grip: Point; tip: Point }> | undefined {
  const [grip, tip] = [facts.anchors[GRIP], facts.anchors[TIP]];
  return grip === undefined || tip === undefined ? undefined : { grip, tip };
}

/**
 * The px vector from a held prop's grip (the hand) to its tip as drawn: the tip turned by the prop's lean around its pivot
 * (the drawing leans the whole item, the grip placed upright), scaled to its height, mirrored when its holder faces left.
 * None for a prop without a tip (or a grip): the hand itself touches.
 */
export function tipOffset(where: Where, prop: PropInScene, way: HeldWay = UPRIGHT): Point | undefined {
  const facts = where.context.facts.prop(prop.prop);
  const ends = facts && endsOf(facts);
  if (facts === undefined || ends === undefined) return undefined;
  const { grip, tip } = ends;
  const scale = propHeight(where, prop, facts) / facts.viewBox.height;
  const pivot = PropFrame.of(facts).pivot();
  const leaned = turned({ x: tip.x - pivot.x, y: tip.y - pivot.y }, way.lean);
  return { x: way.side * scale * (leaned.x + pivot.x - grip.x), y: scale * (leaned.y + pivot.y - grip.y) };
}

/** The whole item's lean now (degrees), as the props layer draws it: its own motion and the wind's; none before the run has its ramps. */
function leanNow(moment: Moment, prop: PropInScene, facts: PropFacts): number {
  const { ramps, frame, where } = moment;
  if (ramps.wind.length === 0) return 0;
  const air = { wind: windAt(ramps, frame, where.context.motion), blowing: blowingAt(ramps, frame) };
  const clock = { frame, mode: where.context.motion };
  return PropMotions.posesOf(facts, prop.motion, propMoment(air, propLook(moment, prop, facts), clock))['']?.rotate ?? 0;
}

/** Who touches with what: the held prop's id (none: the bare hand) and the way the holder faces. */
export type Touching = Readonly<{ with?: string; side?: -1 | 1 }>;

/**
 * Where the hand goes for the prop's tip to land on `point` (px): the point less the tip's offset as drawn now. With
 * the bare hand, or a prop without a tip, the point itself.
 */
export function handFor(moment: Moment, touching: Touching, point: Point): Point {
  const offset = touching.with === undefined ? undefined : heldOffset(moment, touching.with, touching.side ?? 1);
  return offset === undefined ? point : { x: point.x - offset.x, y: point.y - offset.y };
}

/** The tip offset of the prop `id` as drawn now (px), held facing `side`; none when it is not on stage or has no tip. */
function heldOffset(moment: Moment, id: string, side: -1 | 1): Point | undefined {
  const prop = propIn(moment.where.stage.scene, id);
  const facts = prop && moment.where.context.facts.prop(prop.prop);
  if (prop === undefined || facts === undefined) return undefined;
  return tipOffset(moment.where, prop, { side, lean: leanNow(moment, prop, facts) });
}
