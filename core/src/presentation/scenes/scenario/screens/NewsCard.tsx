import type { CSSProperties, FC } from 'react';
import { Part, SCREEN_COLORS as COLORS, placedAt, type ScreenProps } from './ScreenParts.tsx';

const STYLES: Readonly<Record<string, CSSProperties>> = {
  source: { background: COLORS.brand, color: '#FFFFFF', fontWeight: 900, letterSpacing: 1.5, textTransform: 'uppercase', borderRadius: '30px 30px 0 0' },
  headline: { color: COLORS.ink, fontWeight: 900 },
};

/** The news card: a violet strip with the source over a white page with the headline and a magenta rule at its foot. */
export const NewsCard: FC<ScreenProps> = ({ drawing }) => {
  const { panel } = drawing;
  return (
    <>
      <div style={{ ...placedAt(panel), background: COLORS.paper, borderRadius: 30, boxShadow: '0 20px 50px rgba(0, 0, 0, 0.3)', borderBottom: `12px solid ${COLORS.magenta}` }} />
      {drawing.items.map((item, index) => <Part key={index} item={item} style={STYLES[item.role]} />)}
    </>
  );
};
