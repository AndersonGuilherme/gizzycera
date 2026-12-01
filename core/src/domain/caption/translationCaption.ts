import type { Rectangle } from '../layout/Box.ts';
import { Font } from '../layout/Font.ts';
import { TextFit, type Fit } from '../layout/TextFit.ts';
import type { Format } from '../project/Project.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { WORD_CAPTIONS } from './captionLayouts.ts';

// One line of plain text in a dark pill, right under the word caption and as wide as it: 9:16 → y 1427–1491 (above
// the Reels/Shorts buttons), 16:9 → y 1002–1052, under the subtitle.
const HEIGHTS = { vertical: 64, horizontal: 50 } as const;
const FONTS = { vertical: Font.of({ family: 'text', size: 46, lineHeight: 1.2, maximumLines: 1 }), horizontal: Font.of({ family: 'text', size: 38, lineHeight: 1.2, maximumLines: 1 }) } as const;
/** The room the pill keeps on each side of its text, in pixels. */
const PADDING = 22;

const orientation = (aspect: AspectRatio): keyof typeof HEIGHTS => (aspect.vertical() ? 'vertical' : 'horizontal');

/** The translation of a line in another language: what it means, in the project's language, under its caption. */
export const TRANSLATION_CAPTION = {
  padding: PADDING,
  font: (aspect: AspectRatio): Font => FONTS[orientation(aspect)],
  rectangle: (aspect: AspectRatio, format: Format): Rectangle => {
    const caption = WORD_CAPTIONS.rectangle(aspect, format);
    return { x: caption.x, y: caption.y + caption.height, width: caption.width, height: HEIGHTS[orientation(aspect)] };
  },
  /** The text on one line, shrunk (down to 60%) when it is too long for the pill. */
  fit: (text: string, aspect: AspectRatio, format: Format): Fit =>
    TextFit.measure(text, TRANSLATION_CAPTION.font(aspect), TRANSLATION_CAPTION.rectangle(aspect, format).width - 2 * PADDING),
} as const;
