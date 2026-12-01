import type { Point } from '../../../domain/script/SceneElements.ts';
import { FEET } from '../gizzy/measures.ts';

/** Rig units per unit of the approved art (whose feet are at 0, 0): the kids stand as tall as on the lineup. */
export const ART_SCALE = 0.86;

/** Where the art's origin (between the feet) is in the rig (the Gizzy frame: feet at 200, 590). */
export const ART_ORIGIN: Point = { x: 200, y: FEET.y };

/** The transform from the art (scaled by `height`, a taller kid) to the rig. */
export const artTransform = (height = 1): string => `translate(${ART_ORIGIN.x} ${ART_ORIGIN.y}) scale(${ART_SCALE * height})`;

/** A point of the art (scaled by `height`) in rig units. */
export const toRig = (point: Point, height = 1): Point =>
  ({ x: ART_ORIGIN.x + point.x * ART_SCALE * height, y: ART_ORIGIN.y + point.y * ART_SCALE * height });
