import type { KidDesign } from '../KidDesign.ts';
import type { KidMeasures } from '../kidMeasures.ts';
import { stellaBody } from './stellaBody.ts';
import { STELLA } from './stellaColors.ts';
import { stellaBehindHead, stellaHead } from './stellaHead.ts';

/** Stella's body in the art: the head is placed at -4, -426, 1.04 times taller. */
export const STELLA_MEASURES: KidMeasures = {
  shoulders: { left: { x: -70, y: -262 }, right: { x: 74, y: -262 } },
  arm: { upper: 52, fore: 62, thickness: 34 },
  neck: { x: 8, y: -300 },
  head: { center: { x: 20, y: -426 }, radius: 170, top: -630 },
  face: { x: -82, y: -476, width: 150, height: 150 },
  nose: { x: 38, y: -398 },
  cheeks: { left: { x: -46, y: -385 }, right: { x: 103, y: -390 } },
  torso: { left: -108, right: 109, top: -300, bottom: -110 },
  height: 1,
};

/** Stella, the curly-haired girl with the bee bag: a short pink sleeve over her bare arm. */
export const STELLA_DESIGN: KidDesign = {
  measures: STELLA_MEASURES,
  arms: { sleeve: STELLA.pink, long: false, skin: STELLA.skin, thickness: 28 },
  behind: () => '',
  behindHead: stellaBehindHead,
  body: stellaBody,
  head: stellaHead,
};
