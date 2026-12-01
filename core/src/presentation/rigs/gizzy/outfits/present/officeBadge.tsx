import { shade } from '../../../svg.ts';
import { Garment, Patch, type Clothes } from '../Garment.tsx';
import { SHIRT } from '../shapes.ts';

const COLLAR_LEFT = 'M168,292 L200,312 L182,326 L160,300 Z';
const COLLAR_RIGHT = 'M232,292 L200,312 L218,326 L240,300 Z';
// The badge card hangs at the chest from a lanyard round the neck: blank, a plain band at its top (no text, no logo).
const CARD = { x: 218, y: 372, width: 40, height: 54 } as const;

// A shirt with rolled sleeves (drawn on the arms) tucked into trousers, a lanyard (accent) and a blank badge card.
export const officeBadge: Clothes = {
  hem: 446,
  Torso: ({ look, palette }) => (
    <g>
      <Garment path={SHIRT} color={palette.main} look={look} part="shirt" />
      <path d="M200,314 L200,440" stroke={shade(palette.main, -0.2)} strokeWidth={3} />
      {[340, 372, 404].map((y) => <circle key={y} cx={206} cy={y} r={3.5} fill={shade(palette.main, -0.3)} />)}
      <Patch path={COLLAR_LEFT} color={shade(palette.main, 0.06)} look={look} part="collar-left" width={3.5} />
      <Patch path={COLLAR_RIGHT} color={shade(palette.main, 0.06)} look={look} part="collar-right" width={3.5} />
      <path d={`M172,296 L${CARD.x + CARD.width / 2},${CARD.y} L228,296`} fill="none" stroke={palette.accent} strokeWidth={5} strokeLinejoin="round" />
      <g data-part="badge">
        <rect {...CARD} rx={5} fill="#f7f6f1" stroke={shade(palette.accent, -0.2)} strokeWidth={3} />
        <rect x={CARD.x + 4} y={CARD.y + 4} width={CARD.width - 8} height={10} rx={2} fill={palette.accent} />
      </g>
      <path d="M116,440 Q200,452 284,440" fill="none" stroke={shade(palette.legs, -0.2)} strokeWidth={8} />
    </g>
  ),
};
