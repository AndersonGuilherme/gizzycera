/** How word captions write their words: in capitals (the default of short videos) or as the script writes them. */
export const CAPTION_CASES = ['upper', 'asWritten'] as const;
export type CaptionCase = (typeof CAPTION_CASES)[number];

const DEFAULT_CAPTION_CASE: CaptionCase = 'upper';

// A capital after a small letter (iPhone, YouTube) or a dot or slash between letters (gizzycera.com): a brand or an
// address that capitals would spell wrong.
const MIXED_CASE = /\p{Ll}\p{Lu}/u;
const DOTTED_NAME = /[\p{L}\p{N}][./][\p{L}\p{N}]/u;

const isProtected = (word: string): boolean => MIXED_CASE.test(word) || DOTTED_NAME.test(word);

/** The declared case, or upper case. */
export function captionCaseOf(declared?: CaptionCase): CaptionCase {
  return declared ?? DEFAULT_CAPTION_CASE;
}

/** A caption word as it is drawn: capitals keep brands with mixed case and dotted names as written. */
export function casedWord(word: string, captionCase: CaptionCase): string {
  if (captionCase === 'asWritten' || isProtected(word)) return word;
  return word.toUpperCase();
}
