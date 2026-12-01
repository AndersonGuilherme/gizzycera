import type { KidDesign } from '../KidDesign.ts';
import type { KidMeasures } from '../kidMeasures.ts';
import { andyBody, andyTail } from './andyBody.ts';
import { ANDY } from './andyColors.ts';
import { andyHead } from './andyHead.ts';

/** Andy's body in the art: the head is the art's, 1.11 times larger at 0, -565. */
export const ANDY_MEASURES: KidMeasures = {
  shoulders: { left: { x: -80, y: -281 }, right: { x: 72, y: -274 } },
  arm: { upper: 60, fore: 70, thickness: 44 },
  neck: { x: 0, y: -300 },
  head: { center: { x: 0, y: -443 }, radius: 158, top: -652 },
  face: { x: -57, y: -519, width: 164, height: 176 },
  nose: { x: 127, y: -445 },
  cheeks: { left: { x: -69, y: -398 }, right: { x: 109, y: -403 } },
  torso: { left: -105, right: 105, top: -300, bottom: -150 },
  height: 1,
};

/** Andy, the little wolf in the blue hoodie: a long sleeve with its cuff and a cream paw. */
export const ANDY_DESIGN: KidDesign = {
  measures: ANDY_MEASURES,
  arms: { sleeve: ANDY.blue, long: true, cuff: ANDY.blueShade, skin: ANDY.cream, thickness: 38, paw: true },
  behind: andyTail,
  behindHead: () => '',
  body: andyBody,
  head: andyHead,
};
