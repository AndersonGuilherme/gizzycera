import { Box } from '../layout/Box.ts';
import { Stance, type StanceData } from '../scenario/Stance.ts';
import type { AnimalFacts, ElementLookup } from './ElementFacts.ts';
import { PropFrame } from './PropFrame.ts';
import type { PlacedExtra, PlacedProp, StageView } from './StageView.ts';

/**
 * Where a prop or an animal is in a frame (video px). `box`: the part that can hide a face or a text (a prop's cover);
 * `drawing`: all it draws, which the frame edges judge. `front`: drawn over the characters (an animal always is);
 * `held`: in a hand (`holder`'s, drawn right after it); `head`: an animal's head (with its ears), which nothing in front
 * should cover.
 */
export type ElementBox = Readonly<{ id: string; box: Box; drawing: Box; front: boolean; held: boolean; holder?: string; head?: Box }>;
/** The stance of the rig that draws an animal (`undefined`: the rig is not known, so it has no box). */
export type AnimalStances = (animal: AnimalFacts) => StanceData | undefined;

const NO_STANCES: AnimalStances = () => undefined;

function propBox(prop: PlacedProp, facts: ElementLookup): ElementBox[] {
  const known = facts.prop(prop.prop);
  if (known === undefined) return [];
  const [frame, label] = [PropFrame.of(known), `objeto ${prop.id}`];
  const [box, drawing] = [Box.of(label, frame.coverFor(prop.ground, prop.height)), Box.of(label, frame.rectangleFor(prop.ground, prop.height))];
  const holder = prop.heldBy === undefined ? {} : { holder: prop.heldBy };
  return [{ id: prop.id, box, drawing, front: prop.layer === 'front', held: prop.heldBy !== undefined, ...holder }];
}

function extraBox(extra: PlacedExtra, facts: ElementLookup, stances: AnimalStances): ElementBox[] {
  const known = facts.animal(extra.animal);
  const stance = known && stances(known);
  if (stance === undefined) return [];
  const drawn = Stance.of(stance).boxFor(extra.spot);
  const box = Box.of(`animal ${extra.id}`, { x: drawn.x, y: drawn.y, width: drawn.width, height: drawn.height });
  return [{ id: extra.id, box, drawing: box, front: true, held: false, head: Stance.of(stance).headBoxFor(extra.spot) }];
}

/** The boxes of the props and animals a stage view draws, labelled `objeto <id>` and `animal <id>` for the check. */
export class ElementBoxes {
  private constructor() {}

  static of(view: StageView, facts: ElementLookup, stances: AnimalStances = NO_STANCES): ElementBox[] {
    return [...view.props.flatMap((prop) => propBox(prop, facts)), ...view.extras.flatMap((extra) => extraBox(extra, facts, stances))];
  }
}
