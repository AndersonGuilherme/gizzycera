import type { FC } from 'react';
import { Part, SCREEN_COLORS as COLORS, itemsOf, placedAt, type ScreenProps } from './ScreenParts.tsx';

/** The message card: a white card with a violet round badge and the sender, then the text. */
export const MessageCard: FC<ScreenProps> = ({ drawing }) => {
  const [badge] = itemsOf(drawing, 'badge');
  return (
    <>
      <div style={{ ...placedAt(drawing.panel), background: COLORS.paper, borderRadius: 36, border: `3px solid ${COLORS.line}`, boxShadow: '0 20px 50px rgba(0, 0, 0, 0.3)' }} />
      {badge && <div style={{ ...placedAt(badge.rectangle), background: COLORS.gradient, borderRadius: '50%' }} />}
      {drawing.items.filter((item) => item.text).map((item, index) => (
        <Part key={index} item={item} style={{ color: item.role === 'sender' ? COLORS.brand : COLORS.ink, fontWeight: item.role === 'sender' ? 900 : 700 }} />
      ))}
    </>
  );
};
