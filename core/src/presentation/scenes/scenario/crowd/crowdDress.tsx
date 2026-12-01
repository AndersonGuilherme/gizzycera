import { memo, type FC } from 'react';
import { Silhouette } from '../../../../domain/drawing/Silhouette.ts';
import { CHALK, ChalkLine } from '../../../drawing/ChalkLine.tsx';
import { CROWD_BODY } from './crowdBody.ts';
import type { CrowdDress } from './crowdLook.ts';

const { torso, hips } = CROWD_BODY;
const Chalk = memo(ChalkLine);
/** Today's shirt: a rounded block from the shoulders to just below the hips. */
export const SHIRT = Silhouette.roundedRect({ x: -torso.width / 2, y: torso.top, width: torso.width, height: hips - torso.top + 8 }, torso.corner);
// Where a tunic ends standing (feet at 0): at the knee over the hose, or at the ankle (a habit); how far its hem flares.
const HEMS: Readonly<Record<CrowdDress['tunic'], Readonly<{ y: number; flare: number }>>> = { knee: { y: -28, flare: 8 }, ankle: { y: -7, flare: 14 } };

// Seated, a tunic only reaches the seat (its hem never drops below the feet): no longer than the shirt there.
const hemOf = (dress: CrowdDress, drop: number): number => Math.max(hips + 8, Math.min(HEMS[dress.tunic].y, -drop - 4));

/** The torso a garment draws (in the body's units, before the seated drop): the shirt, or a tunic flaring to its hem. */
export function torsoOf(dress: CrowdDress | undefined, drop: number): Silhouette {
  if (dress === undefined) return SHIRT;
  const [half, top, corner] = [torso.width / 2, torso.top, torso.corner];
  const hem = hemOf(dress, drop);
  const wide = half + HEMS[dress.tunic].flare * Math.min(1, (hem - hips) / 30);
  return Silhouette.parse(`M${-half + corner} ${top} L${half - corner} ${top} Q${half} ${top} ${half} ${top + corner} L${wide} ${hem} L${-wide} ${hem} L${-half} ${top + corner} Q${-half} ${top} ${-half + corner} ${top} Z`);
}

type CapeProps = Readonly<{ dress: CrowdDress; drop: number; seed: string }>;

/** A cape behind the body, from the shoulders to the hem and wider than the tunic (it shows at both sides, open in front). */
export const CapeBehind: FC<CapeProps> = ({ dress, drop, seed }) => {
  const hem = hemOf(dress, drop) + 2;
  const outline = Silhouette.parse(`M-30 -132 C-38 -110 -40 ${hem - 40} -42 ${hem} L42 ${hem} C40 ${hem - 40} 38 -110 30 -132 Z`);
  return (
    <>
      <path d={outline.path()} fill={dress.cape} />
      <Chalk outline={outline} seed={`${seed}/cape`} width={CROWD_BODY.chalk} color={CHALK} />
    </>
  );
};

// The cape's short shoulder piece over the chest, the habit's white showing under it.
const SHOULDERS = Silhouette.parse('M-31 -128 C-20 -136 20 -136 31 -128 L32 -104 C14 -96 -14 -96 -32 -104 Z');

/** The cape's shoulder piece, over the torso. */
export const CapeShoulders: FC<Readonly<{ dress: CrowdDress; seed: string }>> = ({ dress, seed }) => (
  <>
    <path d={SHOULDERS.path()} fill={dress.cape} />
    <Chalk outline={SHOULDERS} seed={`${seed}/shoulders`} width={CROWD_BODY.chalk} color={CHALK} />
  </>
);
