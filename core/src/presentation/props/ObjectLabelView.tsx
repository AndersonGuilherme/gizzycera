import type { FC } from 'react';
import type { LabelLayout } from '../../domain/stage/ObjectLabel.ts';
import { TEXT_FONT } from '../scenes/fonts.ts';

// Dark chalk-board ink with a pale halo on bare objects; on a card, dark ink on the pale card.
const INK = '#2b221c';
const HALO = '#f4ecdc';
const CARD = { fill: '#f3ecdd', line: '#3a302a' } as const;
const LINE_HEIGHT = 1.15;

type LabelProps = Readonly<{ layout: LabelLayout; color?: string; card?: boolean }>;

const Card: FC<Readonly<{ layout: LabelLayout }>> = ({ layout: { area, size } }) => (
  <rect x={area.x} y={area.y} width={area.width} height={area.height} rx={size * 0.25} fill={CARD.fill} stroke={CARD.line} strokeWidth={size * 0.08} />
);

/** Short text drawn on an object, centred in its area (`ObjectLabel` lays it out), in the units of the drawing it sits in. */
export const ObjectLabelView: FC<LabelProps> = ({ layout, color = INK, card = false }) => {
  const { area, lines, size } = layout;
  const top = area.y + area.height / 2 - ((lines.length - 1) * size * LINE_HEIGHT) / 2;
  return (
    <g data-part="object-label">
      {card && <Card layout={layout} />}
      <text x={area.x + area.width / 2} textAnchor="middle" dominantBaseline="central" fontFamily={TEXT_FONT} fontWeight={800} fontSize={size} fill={color}
        stroke={card ? undefined : HALO} strokeWidth={card ? undefined : size * 0.14} paintOrder="stroke" strokeLinejoin="round">
        {lines.map((line, index) => <tspan key={index} x={area.x + area.width / 2} y={top + index * size * LINE_HEIGHT}>{line}</tspan>)}
      </text>
    </g>
  );
};
