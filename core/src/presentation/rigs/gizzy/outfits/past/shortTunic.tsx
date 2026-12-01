import { shade } from '../../../svg.ts';
import { Garment, Patch, type Clothes } from '../Garment.tsx';
import { torso } from '../shapes.ts';

const POUCH = 'M226,424 L250,424 L252,452 Q238,460 224,452 Z';

// A boy's knee tunic with a round neck and short side slits, belted, a small pouch at the belt, over hose (`legs`).
export const shortTunic: Clothes = {
  hem: 484,
  Torso: ({ look, palette }) => (
    <g>
      <Garment path={torso(484, 20)} color={palette.main} look={look} part="tunic" />
      <path d="M176,294 Q200,312 224,294" fill="none" stroke={shade(palette.main, -0.3)} strokeWidth={5} />
      <path d="M126,458 L128,488 M274,458 L272,488" stroke={shade(palette.main, -0.3)} strokeWidth={4} strokeLinecap="round" />
      <path d="M118,414 Q200,428 282,414" fill="none" stroke={palette.accent} strokeWidth={9} strokeLinecap="round" />
      <Patch path={POUCH} color={shade(palette.accent, 0.15)} look={look} part="pouch" width={3.5} />
    </g>
  ),
};
