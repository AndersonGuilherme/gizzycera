import { shade } from '../../../svg.ts';
import { Garment, Patch, type Clothes } from '../Garment.tsx';
import { torso } from '../shapes.ts';

// The hood lies on the shoulders, its lining (accent) showing at the edge; the robe closes down the front. No square cap,
// nothing of a modern graduation gown.
const HOOD_BACK = 'M100,304 C96,258 304,258 300,304 C290,326 110,326 100,304 Z';
const HOOD_FRONT = 'M124,302 C146,346 254,346 276,302 C258,290 230,286 200,288 C170,286 142,290 124,302 Z';
const LINING = 'M136,300 C160,334 240,334 264,300 C240,316 160,316 136,300 Z';

// A physician's dark robe to the ankles with wide sleeves (drawn on the arms) and the hood on the shoulders.
export const scholarRobe: Clothes = {
  hem: 546,
  Torso: ({ look, palette }) => (
    <g>
      <Patch path={HOOD_BACK} color={shade(palette.main, -0.2)} look={look} part="hood-back" width={6} />
      <Garment path={torso(546, 32)} color={palette.main} look={look} part="robe" />
      <path d="M200,340 L200,548" stroke={shade(palette.main, -0.3)} strokeWidth={4} />
      <Patch path={HOOD_FRONT} color={shade(palette.main, 0.2)} look={look} part="hood" />
      <Patch path={LINING} color={palette.accent} look={look} part="lining" width={3} />
      <path d="M112,540 Q200,558 288,540" fill="none" stroke={shade(palette.main, -0.25)} strokeWidth={5} />
    </g>
  ),
};
