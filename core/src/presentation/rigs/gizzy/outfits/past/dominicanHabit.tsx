import { shade } from '../../../svg.ts';
import { Garment, Patch, type Clothes } from '../Garment.tsx';
import { torso } from '../shapes.ts';

// The black cloak hangs open from the shoulders, wider than the tunic, and its two fronts cover the body up to the white
// strip of the scapular, so the habit reads black and white even behind the wide white sleeves; its hood lies behind the
// neck; the white hood (capuce) lies on the shoulders. No insignia.
const CLOAK_BACK = 'M104,304 C150,282 250,282 296,304 L334,544 C250,560 150,560 66,544 Z';
const CLOAK_HOOD = 'M98,304 C94,256 306,256 302,304 C292,326 108,326 98,304 Z';
const CLOAK_LEFT = 'M116,300 C140,288 166,286 182,292 L178,548 C140,556 100,552 72,542 Z';
const CLOAK_RIGHT = 'M284,300 C260,288 234,286 218,292 L222,548 C260,556 300,552 328,542 Z';
const SCAPULAR = 'M174,300 L226,300 L230,542 C214,548 186,548 170,542 Z';
const CAPUCE = 'M130,302 C150,348 250,348 270,302 C254,290 228,286 200,288 C172,286 146,290 130,302 Z';

// A Dominican friar (Bologna, 1250): white tunic, scapular and hood (main) with wide sleeves, a leather belt, and the
// black open cloak (accent).
export const dominicanHabit: Clothes = {
  hem: 546,
  Torso: ({ look, palette }) => (
    <g>
      <Patch path={CLOAK_HOOD} color={shade(palette.accent, 0.1)} look={look} part="cloak-hood" width={6} />
      <Garment path={CLOAK_BACK} color={palette.accent} look={look} part="cloak-back" />
      <Garment path={torso(546, 28)} color={palette.main} look={look} part="tunic" />
      <path d="M140,412 Q200,424 260,412" fill="none" stroke="#5a3e28" strokeWidth={8} strokeLinecap="round" />
      <Patch path={SCAPULAR} color={shade(palette.main, -0.06)} look={look} part="scapular" />
      <Garment path={CLOAK_LEFT} color={palette.accent} look={look} part="cloak-left" />
      <Garment path={CLOAK_RIGHT} color={palette.accent} look={look} part="cloak-right" />
      <Patch path={CAPUCE} color={palette.main} look={look} part="capuce" />
    </g>
  ),
};
