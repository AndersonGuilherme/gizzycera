/** Who watches: `general` (the default pace) or `kids` (slower speech; later also cuts and music). */
export const AUDIENCES = ['general', 'kids'] as const;
export type Audience = (typeof AUDIENCES)[number];
