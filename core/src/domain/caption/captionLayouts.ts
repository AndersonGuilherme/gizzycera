import { Box, type Rectangle } from '../layout/Box.ts';
import { Font } from '../layout/Font.ts';
import { TextFit, type Fit } from '../layout/TextFit.ts';
import type { CaptionStyle, Format } from '../project/Project.ts';
import { Words } from '../speech/Words.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { BlockCaption } from './BlockCaption.ts';
import { ACTIVE_WORD_SCALE, WORD_CAPTION_FONT, WordCaption } from './WordCaption.ts';

/** The caption's label in the boxes the `check` judges (what its messages call it). */
export const CAPTION_LABEL = 'legenda';

/** What the `check` sees of the caption of a line; the renderer draws from the same layout object. */
export type CaptionLayout = Readonly<{ box: (text: string, aspect: AspectRatio, format: Format) => Box }>;

type ByAspect<T> = Readonly<{ vertical: T; horizontal: T }>;
const pick = <T>(table: Readonly<Record<Format, ByAspect<T>>>, aspect: AspectRatio, format: Format): T =>
  (aspect.vertical() ? table[format].vertical : table[format].horizontal);

// Words, one line. Story: under the characters' feet (`Placement`), so it covers neither legs nor heads (9:16 →
// y 1330–1427, above the Reels/Shorts buttons; 16:9 → y 905–1002, as a subtitle). Lesson: in the caption area under
// the content (9:16: between the content and the presenters' heads).
const WORD_HEIGHT = Math.round(WORD_CAPTION_FONT.maximumHeight() * ACTIVE_WORD_SCALE);
const WORD_PLACES: Readonly<Record<Format, ByAspect<Rectangle>>> = {
  story: { vertical: { x: 86, y: 1330, width: 908, height: WORD_HEIGHT }, horizontal: { x: 360, y: 905, width: 1200, height: WORD_HEIGHT } },
  lesson: { vertical: { x: 86, y: 1186, width: 908, height: WORD_HEIGHT }, horizontal: { x: 600, y: 877, width: 1224, height: WORD_HEIGHT } },
};

/** Word-by-word captions. */
export const WORD_CAPTIONS = {
  rectangle: (aspect: AspectRatio, format: Format): Rectangle => pick(WORD_PLACES, aspect, format),
  caption: (words: Words, aspect: AspectRatio, format: Format): WordCaption => WordCaption.of(words, WORD_CAPTIONS.rectangle(aspect, format).width),
  // The place does not depend on the text: the words are fitted only when someone asks whether they fit.
  box: (text: string, aspect: AspectRatio, format: Format): Box =>
    Box.fitted(CAPTION_LABEL, WORD_CAPTIONS.rectangle(aspect, format), { get fits() { return WORD_CAPTIONS.caption(Words.fromText(text), aspect, format).fits(); } }),
} as const;

// Blocks, in a dark pill with padding, against the base of their place. Lesson: 16:9 under the content column
// (x 600–1824, y 846–984, two lines); 9:16 across the safe area between the content and the presenters' heads (y 1130–1340).
// Story: centered under the characters' feet, two lines (9:16 y 1330–1498, 16:9 y 898–1026).
type BlockPlace = Readonly<{ rectangle: Rectangle; font: Font }>;
const blockFont = (size: number, maximumLines: number): Font => Font.of({ family: 'text', size, lineHeight: 1.25, maximumLines });
const BLOCK_PLACES: Readonly<Record<Format, ByAspect<BlockPlace>>> = {
  story: {
    vertical: { rectangle: { x: 86, y: 1330, width: 908, height: 168 }, font: blockFont(48, 2) },
    horizontal: { rectangle: { x: 360, y: 898, width: 1200, height: 128 }, font: blockFont(40, 2) },
  },
  lesson: {
    vertical: { rectangle: { x: 86, y: 1130, width: 908, height: 210 }, font: blockFont(48, 3) },
    horizontal: { rectangle: { x: 600, y: 846, width: 1224, height: 138 }, font: blockFont(40, 2) },
  },
};
const PILL_PADDING = { x: 30, y: 14 } as const;

/** A block in its pill: the lines and size `TextFit` chose, and the height of the pill. */
export type Pill = Readonly<{ fit: Fit; font: Font; height: number }>;

/** Block captions, as in the motor: up to 90 characters per block. */
export const BLOCK_CAPTIONS = {
  maximumCharacters: 90,
  padding: PILL_PADDING,
  rectangle: (aspect: AspectRatio, format: Format): Rectangle => pick(BLOCK_PLACES, aspect, format).rectangle,
  caption: (words: Words): BlockCaption => BlockCaption.of(words, BLOCK_CAPTIONS.maximumCharacters),
  pill: (text: string, aspect: AspectRatio, format: Format): Pill => {
    const { rectangle, font } = pick(BLOCK_PLACES, aspect, format);
    const fit = TextFit.measure(text, font, rectangle.width - 2 * PILL_PADDING.x);
    return { fit, font, height: Math.ceil(fit.lines.length * fit.size * font.lineHeight() + 2 * PILL_PADDING.y) };
  },
  /** The blocks of a line as the renderer draws them: from its words (beat brackets removed, spaces collapsed). */
  blocks: (text: string): string[] => BLOCK_CAPTIONS.caption(Words.fromText(text)).cues().map((cue) => cue.text),
  box: (text: string, aspect: AspectRatio, format: Format): Box => {
    const fits = BLOCK_CAPTIONS.blocks(text).every((block) => BLOCK_CAPTIONS.pill(block, aspect, format).fit.fits);
    return Box.fitted(CAPTION_LABEL, BLOCK_CAPTIONS.rectangle(aspect, format), { fits });
  },
} as const;

/**
 * The format whose caption place a scene takes: a scenario stands its characters on the floor, so in a 9:16 lesson it
 * takes the story caption place, under their feet (the lesson one would cover their legs). In 16:9 the lesson caption
 * is already under the feet, above the chapter progress.
 */
export function captionFormatOf(format: Format, sceneType: string | undefined, aspect: AspectRatio): Format {
  return sceneType === 'scenario' && aspect.vertical() ? 'story' : format;
}

/** The caption layout of each style; where it goes depends on the format. `check` and the renderer both pick from here. */
export const CAPTION_LAYOUTS = { words: WORD_CAPTIONS, blocks: BLOCK_CAPTIONS } as const satisfies Readonly<Record<CaptionStyle, CaptionLayout>>;
