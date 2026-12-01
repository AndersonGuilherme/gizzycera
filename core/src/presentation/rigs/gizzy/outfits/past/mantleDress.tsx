import { shade } from '../../../svg.ts';
import { Garment, Patch, type Clothes } from '../Garment.tsx';
import { torso } from '../shapes.ts';

// The mantle hangs from the shoulders behind the gown and falls open over the chest; a cord holds it.
const MANTLE_BACK = 'M118,302 C150,284 250,284 282,302 L308,526 C240,540 160,540 92,526 Z';
const MANTLE_LEFT = 'M122,300 C138,290 160,286 176,292 L166,452 C146,460 118,458 100,448 Z';
const MANTLE_RIGHT = 'M278,300 C262,290 240,286 224,292 L234,452 C254,460 282,458 300,448 Z';
const APRON = 'M154,394 L246,394 L256,522 C228,532 172,532 144,522 Z';
const TIES = 'M138,388 Q200,400 262,388 L262,398 Q200,410 138,398 Z';

// An ankle-length gown (secondary, with its sleeves), a linen apron (accent) and a dark mantle over the shoulders (main).
export const mantleDress: Clothes = {
  hem: 544,
  Torso: ({ look, palette }) => (
    <g>
      <Garment path={MANTLE_BACK} color={shade(palette.main, -0.12)} look={look} part="mantle-back" />
      <Garment path={torso(544, 30)} color={palette.secondary} look={look} part="gown" />
      <path d="M176,294 Q200,312 224,294" fill="none" stroke={shade(palette.secondary, -0.3)} strokeWidth={5} />
      <Patch path={APRON} color={palette.accent} look={look} part="apron" />
      <Patch path={TIES} color={shade(palette.accent, -0.12)} look={look} part="apron-ties" width={3} />
      <Garment path={MANTLE_LEFT} color={palette.main} look={look} part="mantle-left" />
      <Garment path={MANTLE_RIGHT} color={palette.main} look={look} part="mantle-right" />
      <path d="M164,312 Q200,326 236,312" fill="none" stroke={shade(palette.main, -0.35)} strokeWidth={5} strokeLinecap="round" />
    </g>
  ),
};
