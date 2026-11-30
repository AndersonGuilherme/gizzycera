import type { CSSProperties, FC } from 'react';
import { Part, SCREEN_COLORS as COLORS, itemsOf, placedAt, type ScreenProps } from './ScreenParts.tsx';

const BUBBLE: CSSProperties = { borderRadius: 26, fontWeight: 700 };
const STYLES: Readonly<Record<string, CSSProperties>> = {
  'bubble-me': { ...BUBBLE, background: COLORS.brand, color: '#FFFFFF' },
  'bubble-them': { ...BUBBLE, background: COLORS.paper, color: COLORS.ink, border: `2px solid ${COLORS.line}` },
  banner: { background: COLORS.paper, borderRadius: 22, borderLeft: `10px solid ${COLORS.magenta}`, boxShadow: '0 6px 16px rgba(29, 21, 48, 0.18)' },
  'banner-app': { color: COLORS.brand, fontWeight: 900, letterSpacing: 1, textTransform: 'uppercase' },
  'banner-text': { color: COLORS.ink, fontWeight: 700 },
  tile: { background: COLORS.tile, borderRadius: 22 },
  'tile-title': { color: '#FFFFFF', fontWeight: 800, background: 'rgba(29, 21, 48, 0.55)', borderRadius: '0 0 22px 22px' },
  owner: { color: COLORS.muted, fontWeight: 800 },
};

// A flat triangle over the tile, in the middle of the part the title strip leaves free.
const Play: FC<ScreenProps> = ({ drawing }) => {
  const [tile] = itemsOf(drawing, 'tile');
  const [title] = itemsOf(drawing, 'tile-title');
  if (!tile || !title) return null;
  const size = tile.rectangle.height * 0.3;
  const middle = { x: tile.rectangle.x + tile.rectangle.width / 2, y: tile.rectangle.y + (tile.rectangle.height - title.rectangle.height) / 2 };
  return (
    <svg style={{ position: 'absolute', left: middle.x - size / 2, top: middle.y - size / 2 }} width={size} height={size} viewBox="0 0 10 10">
      <polygon points="2,0.5 9.5,5 2,9.5" fill="#FFFFFF" />
    </svg>
  );
};

/** The phone: a rounded ink frame around a pale glass with the owner, a notification banner, a video tile and the bubbles. */
export const PhoneScreen: FC<ScreenProps> = ({ drawing }) => {
  const { panel, inset } = drawing;
  const glass = { x: panel.x + inset / 2, y: panel.y + inset / 2, width: panel.width - inset, height: panel.height - inset };
  return (
    <>
      <div style={{ ...placedAt(panel), background: COLORS.frame, borderRadius: 64, boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)' }} />
      <div style={{ ...placedAt(glass), background: COLORS.glass, borderRadius: 52 }} />
      {drawing.items.map((item, index) => <Part key={index} item={item} style={STYLES[item.role]} />)}
      <Play drawing={drawing} />
    </>
  );
};
