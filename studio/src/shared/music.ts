// The music bed: the pack tracks the picker lists, the person's own file copied into the project, and the choice
// a project (project.json) or a line (script.json) makes.
import type { Audience } from './projects.ts';

/** A bundled track, an own file of the project (`music/…`), a volume factor, or `false` for no music (core's MusicChoice). */
export type MusicChoice = Readonly<{ track?: string; file?: string; volume?: number }> | false;

/** The volume factor's range and step (core's VOLUME_FACTOR_RANGE); 1 is the track as it is. */
export const MUSIC_VOLUME = { min: 0.5, max: 1.5, step: 0.05 } as const;

/** The folder of the project the own files are copied into (never core's reserved `music-pack/`). */
export const OWN_MUSIC_FOLDER = 'music';

/**
 * A pack track as the picker lists it: its name in the interface language, its moods, its length, whether its tone
 * suits the project's audience (a track that does not is still listed, marked) and the URL to hear it (gizzy-media).
 */
export type MusicTrackItem = Readonly<{ id: string; name: string; moods: readonly string[]; seconds: number; suits: boolean; url: string }>;

/** A sound effect to hear before choosing it: its id (a line's or a beat's `sfx`) and its URL (gizzy-media). */
export type SoundEffectItem = Readonly<{ id: string; url: string }>;

/**
 * The pack for a project: the tracks suiting its audience first, and the track it plays when no music is set; and the
 * sound effects, each with the URL that plays it.
 */
export type MusicCatalog = Readonly<{ audience?: Audience; defaultTrack?: string; tracks: readonly MusicTrackItem[]; effects: readonly SoundEffectItem[] }>;

type Channel<Request, Response> = Readonly<{ request: Request; response: Response }>;
type FolderRequest = Readonly<{ folder: string }>;

export type MusicChannels = Readonly<{
  /** The pack tracks for that project's audience (served to the window to hear them). */
  'music.catalog': Channel<FolderRequest, MusicCatalog>;
  /** Asks for an audio file and copies it into the project's `music/` (a new name, never over another): its path, or null. */
  'music.importFile': Channel<FolderRequest, string | null>;
}>;
