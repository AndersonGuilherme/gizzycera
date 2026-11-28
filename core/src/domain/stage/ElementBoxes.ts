import { Box } from '../layout/Box.ts';
import { Stance, type StanceData } from '../scenario/Stance.ts';
import type { AnimalFacts, ElementLookup } from './ElementFacts.ts';
import { PropFrame } from './PropFrame.ts';
import type { PlacedExtra, PlacedProp, StageView } from './StageView.ts';

/**
 * Where a prop or an animal is drawn in a frame (video px). `front`: drawn over the characters (an animal always is);
 * `held`: in a character's hand.
 */
export type ElementBox = Readonly<{ id: string; box: Box; front: boolean; held: boolean }>;
/** The stance of the rig that draws an animal (`undefined`: the rig is not known, so it has no box). */
export type AnimalStances = (animal: AnimalFacts) => StanceData | undefined;

const NO_STANCES: AnimalStances = () => undefined;

function propBox(prop: PlacedProp, facts: ElementLookup): ElementBox[] {
  const known = facts.prop(prop.prop);
  if (known === undefined) return [];
  const box = Box.of(`objeto ${prop.id}`, PropFrame.of(known).rectangleFor(prop.ground, prop.height));
  return [{ id: prop.id, box, front: prop.layer === 'front', held: prop.heldBy !== undefined }];
}

function extraBox(extra: PlacedExtra, facts: ElementLookup, stances: AnimalStances): ElementBox[] {
  const known = facts.animal(extra.animal);
  const stance = known && stances(known);
  if (stance === undefined) return [];
  const drawn = Stance.of(stance).boxFor(extra.spot);
  const box = Box.of(`animal ${extra.id}`, { x: drawn.x, y: drawn.y, width: drawn.width, height: drawn.height });
  return [{ id: extra.id, box, front: true, held: false }];
}

/** The boxes of the props and animals a stage view draws, labelled `objeto <id>` and `animal <id>` for the check. */
export class ElementBoxes {
  private constructor() {}

  static of(view: StageView, facts: ElementLookup, stances: AnimalStances = NO_STANCES): ElementBox[] {
    return [...view.props.flatMap((prop) => propBox(prop, facts)), ...view.extras.flatMap((extra) => extraBox(extra, facts, stances))];
  }
}
