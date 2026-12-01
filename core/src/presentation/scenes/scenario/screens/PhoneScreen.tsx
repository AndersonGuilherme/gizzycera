import type { CSSProperties, FC } from 'react';
import { PhonePhoto } from './PhonePhoto.tsx';
import { PhoneSheet } from './PhoneSheet.tsx';
import { PhoneStatus } from './PhoneStatus.tsx';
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
  'status-battery-text': { color: COLORS.ink, fontWeight: 900, textAlign: 'right' },
  'photo-caption': { color: COLORS.ink, fontWeight: 800, textAlign: 'center' },
  'sheet-head': { background: COLORS.paper, color: COLORS.ink, fontWeight: 800, border: `2px solid ${COLORS.line}` },
  'sheet-head-high': { background: '#EDE4FF', color: COLORS.brand, fontWeight: 900, border: `3px solid ${COLORS.brand}` },
  'sheet-cell': { background: COLORS.paper, border: `1px solid ${COLORS.line}` },
  'sheet-cell-high': { background: '#F6F1FF', border: `1px solid ${COLORS.line}`, borderLeft: `3px solid ${COLORS.brand}`, borderRight: `3px solid ${COLORS.brand}` },
  // The off glass: a faint, still sheen in one corner (it reads as glass, gives no light and never changes).
  dark: { background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.07) 0%, rgba(255, 255, 255, 0) 45%)', borderRadius: 30 },
};
// The status icons and the photo are drawn by their own views; the off glass is near black, not a pure black hole.
const DRAWN_APART: ReadonlySet<string> = new Set(['status-signal', 'status-no-signal', 'status-battery', 'status-battery-fill', 'photo', 'sheet-end']);
const DARK_GLASS = '#0D0B12';
// Off, the black glass in the ink frame read as a plain black rectangle: the frame gets a pale rim and the camera dot.
const OFF_RIM = '6px solid #8c8499';

const CameraDot: FC<Readonly<{ panel: ScreenProps['drawing']['panel']; inset: number }>> = ({ panel, inset }) => (
  <div
    data-part="phone-camera"
    style={{ position: 'absolute', left: panel.x + panel.width / 2 - inset / 3, top: panel.y + inset / 6, width: (inset * 2) / 3, height: (inset * 2) / 3, borderRadius: '50%', background: '#8c8499' }}
  />
);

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

/**
 * The phone: a rounded ink frame around a pale glass with the status row, the owner, a notification banner, a video
 * tile, a photo, a sheet and the bubbles; off (`dark`), the glass is black from its first frame (no light, no fade).
 */
export const PhoneScreen: FC<ScreenProps> = ({ drawing }) => {
  const { panel, inset } = drawing;
  const glass = { x: panel.x + inset / 2, y: panel.y + inset / 2, width: panel.width - inset, height: panel.height - inset };
  const dark = itemsOf(drawing, 'dark').length > 0;
  return (
    <>
      <div style={{ ...placedAt(panel), background: COLORS.frame, borderRadius: 64, boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)', ...(dark ? { border: OFF_RIM, boxSizing: 'border-box' } : {}) }} />
      <div style={{ ...placedAt(glass), background: dark ? DARK_GLASS : COLORS.glass, borderRadius: 52 }} />
      {dark && <CameraDot panel={panel} inset={inset} />}
      {drawing.items.map((item, index) => (DRAWN_APART.has(item.role) ? null : <Part key={index} item={item} style={STYLES[item.role]} />))}
      <PhoneSheet drawing={drawing} />
      <PhoneStatus drawing={drawing} />
      <PhonePhoto drawing={drawing} />
      <Play drawing={drawing} />
    </>
  );
};
