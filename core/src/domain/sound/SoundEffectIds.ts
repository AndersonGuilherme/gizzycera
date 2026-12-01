/** The twelve rising notes of kites popping free, one by one. */
export const KITE_NOTES = ['kite-note-1', 'kite-note-2', 'kite-note-3', 'kite-note-4', 'kite-note-5', 'kite-note-6', 'kite-note-7', 'kite-note-8', 'kite-note-9', 'kite-note-10', 'kite-note-11', 'kite-note-12'] as const;

export type KiteNote = (typeof KITE_NOTES)[number];

/** The sound effects a script may ask for (each one a bundled `public/sounds/<id>.wav`). */
export const SOUND_EFFECTS = [
  'pop', 'whoosh', 'ding', 'dings', 'error', 'success', 'tick', 'boing', 'coin', 'notify', 'gong', 'rimshot', 'drumroll',
  'sneeze-tiny', 'sneeze-small', 'sneeze-big', ...KITE_NOTES, 'whoosh-gust',
] as const;
export type SoundEffect = (typeof SOUND_EFFECTS)[number];
