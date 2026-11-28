// The stage places the Studio's editor reads, in plain `.ts` (no React): the renderer's pure editor functions load this
// part of the Studio index under Node too. `index.ts` re-exports it.
import { AspectRatio, type AspectRatioText } from '../../domain/values/AspectRatio.ts';
import { Placement } from '../../domain/scenario/Placement.ts';
import { ElementPlacement, type CharacterPosition } from '../../domain/stage/ElementPlacement.ts';
import type { ElementPosition, Place } from '../../domain/script/StageElements.ts';
import type { Point } from '../../domain/script/SceneElements.ts';

export { ELEMENT_POSITIONS } from '../../domain/script/StageElements.ts';

const hundredths = (value: number) => Math.round(value * 100) / 100;

/** A named element position as a point of the frame (fractions of its width and height, two decimals). */
export function positionPointOf(position: ElementPosition, aspect: AspectRatioText): Point {
  const ratio = AspectRatio.of(aspect);
  const point = ElementPlacement.placeOf(ElementPlacement.pointOf(position, ratio), ratio);
  return { x: hundredths(point.x), y: hundredths(point.y) };
}

/** Where a character stands in place of an element: the nearest of left, center and right, or the same point. */
export const characterPositionOf = (place: Place): CharacterPosition | Point => ElementPlacement.characterPositionOf(place);

/** How many characters a scene holds in this aspect (more is a check error): a talking animal counts as one. */
export const characterLimitOf = (aspect: AspectRatioText): number => Placement.limitOf(AspectRatio.of(aspect));
