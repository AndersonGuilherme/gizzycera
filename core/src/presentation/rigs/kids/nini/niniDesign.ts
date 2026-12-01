import type { KidDesign } from '../KidDesign.ts';
import type { KidMeasures } from '../kidMeasures.ts';
import { niniBody } from './niniBody.ts';
import { NINI } from './niniColors.ts';
import { niniBehindHead, niniHead } from './niniHead.ts';

/** Nini's body in the art (the head placed at 0, -607), drawn 12% taller from the feet: the oldest and tallest. */
export const NINI_MEASURES: KidMeasures = {
  shoulders: { left: { x: -69, y: -318 }, right: { x: 66, y: -318 } },
  arm: { upper: 64, fore: 72, thickness: 36 },
  neck: { x: 0, y: -345 },
  head: { center: { x: 18, y: -442 }, radius: 150, top: -622 },
  face: { x: -59, y: -494, width: 153, height: 138 },
  nose: { x: 53, y: -414 },
  cheeks: { left: { x: -58, y: -389 }, right: { x: 112, y: -398 } },
  torso: { left: -91, right: 91, top: -334, bottom: -134 },
  height: 1.12,
};

/** Nini, the crafter in the purple apron: a short cream sleeve over her bare arm. */
export const NINI_DESIGN: KidDesign = {
  measures: NINI_MEASURES,
  arms: { sleeve: NINI.cream, long: false, skin: NINI.skin, thickness: 28 },
  behind: () => '',
  behindHead: niniBehindHead,
  body: niniBody,
  head: niniHead,
};
