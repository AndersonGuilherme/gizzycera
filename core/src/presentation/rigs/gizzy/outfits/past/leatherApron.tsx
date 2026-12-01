import { shade } from '../../../svg.ts';
import { Garment, Patch, type Clothes } from '../Garment.tsx';
import { torso } from '../shapes.ts';

// A heavy leather bib from the chest to below the knees, a strap round the neck and ties at the waist, a pocket and a
// loop for a tool. Plain: no buckles, no hardware of a modern welder's apron.
const BIB = 'M164,330 L236,330 L240,392 Q262,396 266,404 L272,516 C236,528 164,528 128,516 L134,404 Q138,396 160,392 Z';
const POCKET = 'M146,438 L188,438 L186,478 L148,478 Z';

// The work gown (secondary, its sleeves rolled up) under the leather apron (main); straps and the loop in the accent.
export const leatherApron: Clothes = {
  hem: 538,
  Torso: ({ look, palette }) => (
    <g>
      <Garment path={torso(538, 28)} color={palette.secondary} look={look} part="gown" />
      <path d="M176,294 Q200,310 224,294" fill="none" stroke={shade(palette.secondary, -0.3)} strokeWidth={5} />
      <path d="M170,334 L178,294 M230,334 L222,294" stroke={palette.accent} strokeWidth={7} strokeLinecap="round" />
      <Garment path={BIB} color={palette.main} look={look} part="apron" />
      <path d="M134,402 L118,408 M266,402 L282,408" stroke={palette.accent} strokeWidth={7} strokeLinecap="round" />
      <Patch path={POCKET} color={shade(palette.main, -0.16)} look={look} part="pocket" width={3.5} />
      <path d="M232,446 a12,16 0 1,0 0.1,0" fill="none" stroke={palette.accent} strokeWidth={5} />
      {[[170, 336], [230, 336]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={4} fill={shade(palette.accent, 0.3)} />)}
    </g>
  ),
};
