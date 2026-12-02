import type { MusicCueJson } from '../music/MusicPlan.ts';
import type { SoundEffect } from '../script/Line.ts';
import { KITE_NOTES, type KiteNote } from '../sound/SoundEffectIds.ts';
import type { SoundEffectJson, SegmentJson, VideoProps } from '../timeline/VideoProps.ts';
import { Fps, Seconds } from '../values/Time.ts';
import type { VideoClock } from './VideoClock.ts';

/** A sound placed in the video: the file (relative to the public folder), its first frame, how long it plays and its volume. */
export type SoundCue = Readonly<{ file: string; from: number; duration: number; volume: number }>;

/** A stretch of the music bed in video frames: the file loops from `from` for `duration`; `keyframes` ([frame, volume], from its start) shape its volume. */
export type MusicCue = Readonly<MusicCueJson>;

const KITE_NOTE_VOLUME = 0.24;
// The motor volumes (`motor/src/Lesson.tsx`), and the comedy sounds' at the same level: the effects stay under the voice.
// A sneeze as an effect sits a little higher (it is a character's sound); the kite notes and the gust stay soft.
const EFFECT_VOLUMES: Readonly<Record<SoundEffect, number>> = {
  'pop': 0.35, 'whoosh': 0.18, 'ding': 0.3, 'dings': 0.28, 'error': 0.32, 'success': 0.3, 'tick': 0.25,
  'boing': 0.3, 'coin': 0.26, 'notify': 0.28, 'gong': 0.28, 'rimshot': 0.32, 'drumroll': 0.3,
  'sneeze-tiny': 0.4, 'sneeze-small': 0.42, 'sneeze-big': 0.45, 'whoosh-gust': 0.16,
  'bell-near': 0.3, 'bell-far': 0.12, 'bell-prime': 0.22, 'bell-sext': 0.26, 'plastic-crackle': 0.22, 'laughter-offscreen': 0.14,
  'flame-blow': 0.22, 'press-creak': 0.25, 'air-whistle': 0.14, 'door-knock': 0.35,
  'table-knock': 0.34, 'click-fit': 0.3, 'roll-small': 0.24, 'creak-soft': 0.22, 'slide-whistle': 0.2, 'water-wash': 0.2,
  'splash-small': 0.3, 'splash-tiny': 0.26, 'splash-big': 0.34, 'plop-soft': 0.34, 'plop-tiny': 0.28, 'cream-plop': 0.32, 'drip': 0.24,
  ...Object.fromEntries(KITE_NOTES.map((note) => [note, KITE_NOTE_VOLUME])) as Record<KiteNote, number>,
};
/** How loud a sound effect plays (0..1). */
export const effectVolume = (sound: SoundEffect): number => EFFECT_VOLUMES[sound];
const EFFECT_SECONDS = 3;
const VOICE_VOLUME = 1;

/** The files of the sound effects, copied from `motor/assets/sfx` with the same names as the script sounds. */
export const soundFile = (sound: SoundEffect): string => `sounds/${sound}.wav`;

/** What the video plays: the voice of each segment, the sound effects and the music bed, in video frames. */
export class SoundTrack {
  readonly #props: VideoProps;
  readonly #clock: VideoClock;

  private constructor(props: VideoProps, clock: VideoClock) {
    this.#props = props;
    this.#clock = clock;
  }

  static of(props: VideoProps, clock: VideoClock): SoundTrack {
    return new SoundTrack(props, clock);
  }

  voices(): SoundCue[] {
    return this.#props.segments.flatMap((segment) => this.#voice(segment));
  }

  /** Each effect plays for up to 3 s, never past the end of the video. */
  effects(): SoundCue[] {
    return this.#props.soundEffects.map((effect) => this.#effect(effect));
  }

  /** The music bed, moved by the lead-in like the voices (its fade in starts with the first word, the lead-in stays silent); props from before the option have none. */
  music(): MusicCue[] {
    return (this.#props.music ?? []).map((cue) => ({ ...cue, from: this.#clock.toVideo(cue.from) }));
  }

  #voice(segment: SegmentJson): SoundCue[] {
    if (!segment.audio) return [];
    return [{ file: segment.audio, from: this.#clock.toVideo(segment.start), duration: segment.totalDuration, volume: VOICE_VOLUME }];
  }

  #effect({ frame, sound }: SoundEffectJson): SoundCue {
    const from = this.#clock.toVideo(frame);
    const longest = Seconds.of(EFFECT_SECONDS).toFrames(Fps.DEFAULT).value();
    const duration = Math.max(1, Math.min(longest, this.#clock.durationInFrames() - from));
    return { file: soundFile(sound), from, duration, volume: EFFECT_VOLUMES[sound] };
  }
}
