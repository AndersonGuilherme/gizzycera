import type { SoundEffect } from '../sound/SoundEffectIds.ts';

/** How long a silent line may keep the screen, in seconds: a beat of action or an end card, never a dead stretch. */
export const SILENCE_SECONDS = { min: 0.5, max: 6 } as const;

/**
 * What performs a line instead of a voice, exactly one of the two (the schema refuses both or neither): a sound effect
 * (a sneeze: the effect is its audio, the text its caption) or a silence of `silence` seconds (an action or an end card
 * on screen: no sound, no caption, its text only places the beats).
 */
export type Performer = Readonly<{ sfx?: SoundEffect; silence?: number }>;
