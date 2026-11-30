import type { CSSProperties, FC } from 'react';
import type { Rectangle } from '../../../../domain/layout/Box.ts';
import type { ScreenDrawing } from '../../../../domain/scenario/ScreenLayout.ts';
import type { ScreenItem } from '../../../../domain/scenario/screenItems.ts';
import { TEXT_FONT } from '../../fonts.ts';
import { THEME } from '../../lesson/theme.ts';

/** Our own colours for the screens: the lesson theme's violet and magenta on white and ink, never an app's palette. */
export const SCREEN_COLORS = { ...THEME, tile: '#0EA5A4', frame: '#1D1530', glass: '#F7F1FF', paper: '#FFFFFF' } as const;

export const placedAt = (rectangle: Rectangle): CSSProperties => ({ position: 'absolute', left: rectangle.x, top: rectangle.y, width: rectangle.width, height: rectangle.height, boxSizing: 'border-box' });

/** One drawn part: its box in `style` and, when it has a text, the lines `TextFit` chose, one per row. */
export const Part: FC<Readonly<{ item: ScreenItem; style?: CSSProperties }>> = ({ item, style }) => {
  const { text } = item;
  return (
    <div style={{ ...placedAt(item.rectangle), ...style, ...(text ? { padding: text.padding, fontFamily: TEXT_FONT, fontSize: text.fit.size, lineHeight: text.font.lineHeight(), whiteSpace: 'pre' } : {}) }}>
      {text?.fit.lines.map((line, index) => <div key={index}>{line}</div>)}
    </div>
  );
};

export const itemsOf = (drawing: ScreenDrawing, role: string): readonly ScreenItem[] => drawing.items.filter((item) => item.role === role);

export type ScreenProps = Readonly<{ drawing: ScreenDrawing }>;
