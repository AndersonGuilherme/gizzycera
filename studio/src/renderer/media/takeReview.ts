/** A take stopped and waiting for the person's answer: listen, then approve it or record again. */
export type TakeUnderReview = Readonly<{ lineId: string; wav: Uint8Array; url: string }>;

/** The text to read aloud: the line as the caption shows it, without the [brackets] that mark its beats. */
export const readAloudText = (text: string): string => text.replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim();
