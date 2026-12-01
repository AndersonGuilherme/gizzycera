import { shade } from '../../../svg.ts';
import { Garment, Patch, type Clothes } from '../Garment.tsx';
import { torso } from '../shapes.ts';

// The hoodie's hood folded behind the neck, its ribbed collar round the tunic's neckline and its strings peeking out.
const HOOD = 'M92,302 C92,252 308,252 308,302 C298,328 102,328 92,302 Z';
const COLLAR = 'M160,292 C176,318 224,318 240,292 C226,304 174,304 160,292 Z';
// A slit in the tunic's side over the hoodie's kangaroo pocket.
const SLIT = 'M244,362 C258,384 258,410 246,432 C236,410 236,384 244,362 Z';

// A borrowed undyed tunic to mid-calf over the grey hoodie (jeans and sneakers under it), a cord at the waist.
export const tunicOverHoodie: Clothes = {
  hem: 532,
  Torso: ({ look, palette }) => (
    <g>
      <Patch path={HOOD} color={shade(palette.secondary, -0.22)} look={look} part="hood" width={6} />
      <Garment path={torso(532, 26)} color={palette.main} look={look} part="tunic" />
      <Patch path={COLLAR} color={palette.secondary} look={look} part="collar" width={3.5} />
      <path d="M184,306 v22 M216,306 v22" stroke={shade(palette.secondary, 0.45)} strokeWidth={4} strokeLinecap="round" />
      <Patch path={SLIT} color={palette.secondary} look={look} part="slit" width={3.5} />
      <path d="M242,384 L252,392" stroke={shade(palette.secondary, -0.35)} strokeWidth={4} strokeLinecap="round" />
      <path d="M116,408 Q200,424 284,408" fill="none" stroke={palette.accent} strokeWidth={7} strokeLinecap="round" />
      <path d="M214,418 q4,26 -4,44 M222,417 q8,24 4,40" fill="none" stroke={palette.accent} strokeWidth={5} strokeLinecap="round" />
      <path d="M110,516 Q200,534 290,516" fill="none" stroke={shade(palette.main, -0.18)} strokeWidth={5} />
    </g>
  ),
};
