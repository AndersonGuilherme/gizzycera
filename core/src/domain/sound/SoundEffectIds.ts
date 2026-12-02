/** The twelve rising notes of kites popping free, one by one. */
export const KITE_NOTES = ['kite-note-1', 'kite-note-2', 'kite-note-3', 'kite-note-4', 'kite-note-5', 'kite-note-6', 'kite-note-7', 'kite-note-8', 'kite-note-9', 'kite-note-10', 'kite-note-11', 'kite-note-12'] as const;

/** The bells of the town. */
export const BELL_SOUNDS = ['bell-near', 'bell-far', 'bell-prime', 'bell-sext'] as const;
/** Plastic, laughter next door, a flame, a press, air and knocks. */
export const FOLEY_SOUNDS = ['plastic-crackle', 'laughter-offscreen', 'flame-blow', 'press-creak', 'air-whistle', 'door-knock'] as const;
/** The play bakery: a wobbly table, a pebble clicking in, a cherry rolling, a creak, a slide whistle, water, splashes, plops and a drip. */
export const KITCHEN_SOUNDS = [
  'table-knock', 'click-fit', 'roll-small', 'creak-soft', 'slide-whistle',
  'water-wash', 'splash-small', 'splash-tiny', 'splash-big', 'plop-soft', 'plop-tiny', 'cream-plop', 'drip',
] as const;

export type KiteNote = (typeof KITE_NOTES)[number];

/** The sound effects a script may ask for (each one a bundled `public/sounds/<id>.wav`). */
export const SOUND_EFFECTS = [
  'pop', 'whoosh', 'ding', 'dings', 'error', 'success', 'tick', 'boing', 'coin', 'notify', 'gong', 'rimshot', 'drumroll',
  'sneeze-tiny', 'sneeze-small', 'sneeze-big', ...KITE_NOTES, 'whoosh-gust',
  ...BELL_SOUNDS, ...FOLEY_SOUNDS, ...KITCHEN_SOUNDS,
] as const;
export type SoundEffect = (typeof SOUND_EFFECTS)[number];
