import type { SoundEffect } from '../sound/SoundEffectIds.ts';
import type { ClipName } from '../series/SeriesClips.ts';

/** How long a silent line may keep the screen, in seconds: a beat of action or an end card, never a dead stretch. */
export const SILENCE_SECONDS = { min: 0.5, max: 6 } as const;

/**
 * What performs a line instead of a voice, exactly one of them (the schema refuses more or none): a sound effect (a
 * sneeze: the effect is its audio, the text its caption), a silence of `silence` seconds (an action or an end card on
 * screen: no sound, no caption, its text only places the beats) or one of the series' clips (`clip`: the opening, the
 * title card, the closing), which the load turns into a silence as long as the clip with its `video` (relative to the
 * project folder) to play over it.
 */
export type Performer = Readonly<{ sfx?: SoundEffect; silence?: number; clip?: ClipName; video?: string }>;
