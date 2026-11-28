import type { Rectangle } from '../../../../domain/layout/Box.ts';
import { GRIP, type PropFacts } from '../../../../domain/stage/ElementFacts.ts';
import { PropFrame } from '../../../../domain/stage/PropFrame.ts';
import type { PlacedProp } from '../../../../domain/stage/StageView.ts';
import type { Holder } from './stageFigures.ts';

// A prop's chalk line is as wide as its characters' (6 rig units of a 630-unit tall drawing).
const CHALK_WIDTH = 6;
const RIG_HEIGHT = 630;

/** Where a prop's drawing goes (its view box on the frame), which way it faces and its chalk width in px. */
export type PropPlacing = Readonly<{ corner: Rectangle; side: -1 | 1; chalk: number }>;

/**
 * A held prop faces the way its holder faces: mirrored around its grip, so the grip stays in the hand. Its chalk is as
 * wide as its holder's; a prop nobody holds takes the chalk of a character drawn alone (`figureHeight`, the height
 * props are sized by).
 */
export function propPlacing(prop: PlacedProp, facts: PropFacts, holding: Readonly<{ holder?: Holder; figureHeight: number }>): PropPlacing {
  const frame = PropFrame.of(facts);
  const side = holding.holder?.side ?? 1;
  const chalk = (CHALK_WIDTH * (holding.holder?.height ?? holding.figureHeight)) / RIG_HEIGHT;
  return { corner: frame.rectangleFor(facedGround(prop, facts, side), prop.height), side, chalk };
}

// Mirrored around the grip (its ground point when it has none): the ground goes to the other side of the grip.
function facedGround(prop: PlacedProp, facts: PropFacts, side: -1 | 1): PlacedProp['ground'] {
  const grip = facts.anchors[GRIP];
  if (side > 0 || grip === undefined) return prop.ground;
  const gripX = PropFrame.of(facts).pointFor(prop.ground, prop.height, grip).x;
  return { x: 2 * gripX - prop.ground.x, y: prop.ground.y };
}
