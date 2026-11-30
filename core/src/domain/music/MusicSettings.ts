/** What a script says about the music bed: a bundled track, the person's own file, a volume factor, or `false` for none. */
export type MusicChoice = Readonly<{ track?: string; file?: string; volume?: number }> | false;

/** A line that sets `music` changes it from its start frame. */
export type MusicChange = Readonly<{ frame: number; choice: MusicChoice }>;

/** A stretch of narration, in frames. */
export type SpeechSpan = Readonly<{ from: number; to: number }>;

export const BASE_VOLUME = { general: 0.16, kids: 0.12 } as const;
export const DUCKED_VOLUME = 0.05;
export const DUCK_DOWN_S = 0.25;
export const DUCK_UP_S = 0.6;
export const FADE_IN_S = 1;
export const FADE_OUT_S = 1.5;
export const VOLUME_FACTOR_RANGE = { min: 0.5, max: 1.5 } as const;

/** The audio formats an own music file may have (the render and the Studio's preview both play them), with their media type. */
export const MUSIC_FILE_TYPES: Readonly<Record<string, string>> = {
  '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.flac': 'audio/flac',
};
export const MUSIC_FILE_EXTENSIONS: readonly string[] = Object.keys(MUSIC_FILE_TYPES);

/** Whether a file name has one of those formats (any letter case). */
export const isMusicFile = (file: string): boolean => MUSIC_FILE_EXTENSIONS.some((extension) => file.toLowerCase().endsWith(extension));
