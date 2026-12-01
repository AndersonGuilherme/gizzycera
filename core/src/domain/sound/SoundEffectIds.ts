/** The sound effects a script may ask for (each one a bundled `public/sounds/<id>.wav`). */
export const SOUND_EFFECTS = ['pop', 'whoosh', 'ding', 'dings', 'error', 'success', 'tick', 'boing', 'coin', 'notify', 'gong', 'rimshot', 'drumroll'] as const;
export type SoundEffect = (typeof SOUND_EFFECTS)[number];
