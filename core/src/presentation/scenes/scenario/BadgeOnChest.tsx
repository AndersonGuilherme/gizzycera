import type { FC } from 'react';
import type { Spot } from '../../../domain/scenario/Placement.ts';
import { Stance, type StanceData } from '../../../domain/scenario/Stance.ts';
import { badgeLayout, type Badge } from '../../../domain/stage/ObjectLabel.ts';
import { ObjectLabelView } from '../../props/ObjectLabelView.tsx';

type BadgeProps = Readonly<{ badge: Badge; spot: Spot; stance: StanceData }>;

/** A name badge on a standing character's chest: a pale card with its text, drawn over the body, never mirrored. */
export const BadgeOnChest: FC<BadgeProps> = ({ badge, spot, stance }) => {
  const { card, text } = badgeLayout(badge);
  const place = Stance.of(stance);
  const [one, other] = [place.pointFor(spot, { x: card.x, y: card.y }), place.pointFor(spot, { x: card.x + card.width, y: card.y + card.height })];
  const [left, width] = [Math.min(one.x, other.x), Math.abs(other.x - one.x)];
  return (
    <svg data-part="badge" viewBox={`${card.x} ${card.y} ${card.width} ${card.height}`} width={width} height={other.y - one.y}
      style={{ position: 'absolute', left, top: one.y, overflow: 'visible' }}>
      <rect x={card.x} y={card.y} width={card.width} height={card.height} rx={10} fill="#f3ecdd" stroke="#3a302a" strokeWidth={4} />
      <ObjectLabelView layout={text} color={badge.color} card={false} />
    </svg>
  );
};
