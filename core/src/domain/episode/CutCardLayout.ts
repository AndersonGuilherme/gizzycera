import type { Rectangle } from '../layout/Box.ts';
import { Font } from '../layout/Font.ts';
import { SafeArea } from '../layout/SafeArea.ts';
import { TextBlock } from '../lesson/TextBlock.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import type { CardJson } from './cutCards.ts';

/** The card's emblem and text, stacked and centred in the safe area. */
export type CutCardDrawing = Readonly<{ emblem: Rectangle; text: TextBlock }>;

type ByAspect = Readonly<{ vertical: Font; horizontal: Font }>;

// `Parte N` big on one line, as the series name on the title card; the calls in the text family, up to four lines.
const BIG: ByAspect = {
  vertical: Font.of({ family: 'display', size: 150, lineHeight: 1.05, maximumLines: 1 }),
  horizontal: Font.of({ family: 'display', size: 160, lineHeight: 1.05, maximumLines: 1 }),
};
const CALL: ByAspect = {
  vertical: Font.of({ family: 'text', size: 84, lineHeight: 1.2, maximumLines: 4 }),
  horizontal: Font.of({ family: 'text', size: 76, lineHeight: 1.2, maximumLines: 3 }),
};
const FONTS: Readonly<Record<CardJson['kind'], ByAspect>> = { part: BIG, call: CALL, end: CALL };
const EMBLEM = { vertical: 220, horizontal: 180 } as const;
const GAP = 56;
const WIDEST_TEXT = 1400;

const side = (aspect: AspectRatio): keyof ByAspect => (aspect.vertical() ? 'vertical' : 'horizontal');

/** Where a cut card draws its emblem and its text: one column centred in the safe area of the aspect. */
export class CutCardLayout {
  static for(card: Pick<CardJson, 'kind' | 'text'>, aspect: AspectRatio): CutCardDrawing {
    const safe = SafeArea.for(aspect);
    const size = EMBLEM[side(aspect)];
    const width = Math.min(safe.width, WIDEST_TEXT);
    const place = { x: safe.x + (safe.width - width) / 2, y: size + GAP, width };
    const text = TextBlock.at('cartão do corte', place, { text: card.text, font: FONTS[card.kind][side(aspect)] });
    const offset = safe.y + Math.max(0, (safe.height - text.bottom()) / 2);
    return { emblem: { x: safe.x + (safe.width - size) / 2, y: offset, width: size, height: size }, text: text.movedDown(offset) };
  }
}
