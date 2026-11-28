/** How word captions write their words: in capitals (the default of short videos) or as the script writes them. */
export const CAPTION_CASES = ['upper', 'asWritten'] as const;
export type CaptionCase = (typeof CAPTION_CASES)[number];

const DEFAULT_CAPTION_CASE: CaptionCase = 'upper';

// A capital after a small letter (iPhone, YouTube), a plural of capitals (APIs, URLs), a dot between letters
// (gizzycera.com) or a protocol (https://): a brand or an address that capitals would spell wrong. A slash alone
// ("e/ou", "km/h") is not an address.
const PROTECTED = [/\p{Ll}\p{Lu}/u, /\p{Lu}{2,}\p{Ll}+/u, /[\p{L}\p{N}]\.[\p{L}\p{N}]/u, /^\p{L}+:\/\//u];

const isProtected = (word: string): boolean => PROTECTED.some((pattern) => pattern.test(word));

/** The declared case, or upper case. */
export function captionCaseOf(declared?: CaptionCase): CaptionCase {
  return declared ?? DEFAULT_CAPTION_CASE;
}

/** A caption word as it is drawn: capitals keep brands with mixed case and dotted names as written. */
export function casedWord(word: string, captionCase: CaptionCase): string {
  if (captionCase === 'asWritten' || isProtected(word)) return word;
  return word.toUpperCase();
}
