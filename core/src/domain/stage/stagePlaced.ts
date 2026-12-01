import type { Point } from '../script/SceneElements.ts';
import type { ExtraInScene, PropInScene } from '../script/StageElements.ts';
import type { PropFacts } from './ElementFacts.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import type { PlacedExtra, PlacedProp } from './StageView.ts';
import { extraIdOf, propIdOf } from './elementList.ts';
import { FPS, type Flight } from './stageFlight.ts';
import { flyingPoint, restingPoint, type Moment } from './stageLayout.ts';
import { propGround, propHeight, type Where } from './stagePixels.ts';
import { litAt, openAt } from './stageRamps.ts';

const propPoint = (moment: Moment, where: Where, prop: PropInScene): Point | undefined =>
  flyingPoint(moment, propIdOf(prop)) ?? restingPoint(moment, propIdOf(prop), prop) ?? propGround(where, prop);

const travelOf = (moment: Moment, flight: Flight | undefined): number => (flight === undefined ? 0 : (moment.frame - flight.move.start) / FPS);

// Its label, only when it has one (a placed prop keeps its shape otherwise).
const labelOf = (prop: PropInScene): Pick<PlacedProp, 'label'> => (prop.label === undefined ? {} : { label: prop.label });

/** Everything about a drawn prop but where it is. */
export function propLook(moment: Moment, prop: PropInScene, facts: PropFacts): Omit<PlacedProp, 'ground' | 'height'> {
  const id = propIdOf(prop);
  const flight = moment.active.get(id);
  const moving = flight !== undefined;
  const travelSeconds = travelOf(moment, flight);
  const holder = moving ? flight.spec.grasp : prop.at?.of;
  const held = holder === undefined ? {} : { heldBy: holder };
  const motion = prop.motion && { motion: prop.motion };
  const [open, lit] = [openAt(moment.ramps, moment.frame, prop), litAt(moment.ramps, moment.frame, prop)];
  return { id, prop: prop.prop, layer: prop.layer ?? facts.layer, ...held, colors: { ...facts.colors, ...prop.colors }, ...motion, open, lit, moving, travelSeconds, ...labelOf(prop) };
}

/** A prop of the library as drawn now; one the library does not know is not drawn (the check reports it). */
export function placedProp(moment: Moment, where: Where, prop: PropInScene): PlacedProp[] {
  const facts = where.context.facts.prop(prop.prop);
  const ground = facts === undefined ? undefined : propPoint(moment, where, prop);
  if (facts === undefined || ground === undefined) return [];
  return [{ ...propLook(moment, prop, facts), ground, height: propHeight(where, prop, facts) }];
}

/** The way a move goes (1 toward the right), or `side` when nothing moves it. */
function headingOf(flight: Flight | undefined, side: -1 | 1): -1 | 1 {
  if (flight === undefined) return side;
  return (Math.sign(flight.move.path.end().x - flight.move.path.start().x) || side) as -1 | 1;
}

/** An extra on its spot, or walking along its move (facing the way it goes). */
export function placedExtra(moment: Moment, where: Where, extra: ExtraInScene): PlacedExtra[] {
  const id = extraIdOf(extra);
  const spot = ElementPlacement.extraSpot(extra, id, where.context.aspect);
  const feet = flyingPoint(moment, id) ?? restingPoint(moment, id, extra) ?? spot;
  const motion = extra.motion && { motion: extra.motion };
  const placed = { ...spot, x: feet.x, y: feet.y, side: headingOf(moment.active.get(id), spot.side) };
  return [{ id, animal: extra.animal, spot: placed, ...motion, colors: extra.colors ?? {}, moving: moment.active.has(id) }];
}
