import type { CSSProperties, FC, ReactNode } from 'react';
import type { Hand } from '../../../domain/insert/Document.ts';
import type { TextItem } from '../../../domain/insert/documentMeasures.ts';
import { TEXT_FONT } from '../fonts.ts';

/** How a hand writes, with the bundled Nunito only (decision D3): its slant (degrees), its weight and its ink. */
export type HandStyle = Readonly<{ slant: number; weight: number; ink: string }>;

/** Print (no hand) stands upright; each of the four hands leans, presses and inks its own way. */
export const PRINT: HandStyle = { slant: 0, weight: 600, ink: '#2b241c' };
export const HAND_STYLES: Readonly<Record<Hand, HandStyle>> = {
  1: { slant: -9, weight: 700, ink: '#3d2a17' },
  2: { slant: -15, weight: 500, ink: '#1d3352' },
  3: { slant: 5, weight: 800, ink: '#6a2416' },
  4: { slant: -4, weight: 400, ink: '#2c4a2a' },
};

// The page's own words (the title and the column heads) are print, heavier.
const ROLE_WEIGHT: Readonly<Partial<Record<TextItem['role'], number>>> = { title: 800, head: 800 };

export const handOf = (item: Pick<TextItem, 'hand' | 'role'>): HandStyle => {
  const style = item.hand === undefined ? PRINT : HAND_STYLES[item.hand];
  return { ...style, weight: ROLE_WEIGHT[item.role] ?? style.weight };
};

/** The words of an item in its hand: its lines at the size `TextFit` chose, leaning from their baseline. */
export const HandWriting: FC<Readonly<{ item: TextItem; children?: ReactNode }>> = ({ item, children }) => {
  const style = handOf(item);
  const css: CSSProperties = {
    position: 'absolute', left: item.area.x, top: item.area.y, width: item.area.width, height: item.area.height, fontFamily: TEXT_FONT,
    fontWeight: style.weight, fontSize: item.fit.size, lineHeight: item.font.lineHeight(), color: style.ink, whiteSpace: 'pre-line',
    transform: `skewX(${style.slant}deg)`, transformOrigin: 'left bottom',
  };
  return <div style={css}>{item.fit.lines.join('\n')}{children}</div>;
};
