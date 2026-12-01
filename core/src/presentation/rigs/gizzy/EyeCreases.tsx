import type { FC } from 'react';
import { EYES, HEAD } from './measures.ts';
import { eyeScaleOf, skinOf, type Look } from './parameters.ts';

// Two short lines fanning out from each eye's outer corner (rig units from the corner, drawn for the right eye).
const LINES = [[[6, -6], [20, -13]], [[7, 4], [21, 8]]] as const;

/** An elder's lines at the outer corners of the eyes, in the skin's line color, just past the eye's edge. */
export const EyeCreases: FC<Readonly<{ look: Look }>> = ({ look }) => {
  const corner = EYES.spacing + (EYES.width / 2) * eyeScaleOf(look);
  const path = ([-1, 1] as const).flatMap((side) => LINES.map(([[x1, y1], [x2, y2]]) => {
    const x = HEAD.x + side * corner;
    return `M${x + side * x1},${EYES.y + y1} L${x + side * x2},${EYES.y + y2}`;
  })).join(' ');
  return <path d={path} fill="none" stroke={skinOf(look).line} strokeWidth={4} strokeLinecap="round" opacity={0.6} />;
};
