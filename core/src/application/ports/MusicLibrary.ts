import type { Audience } from '../../domain/project/Audience.ts';
import type { MusicTrack } from '../../domain/music/MusicTrack.ts';

/** The bundled music tracks: each by id, the default for an audience, and where its audio file is. */
export interface MusicLibrary {
  tracks(): readonly MusicTrack[];
  track(id: string): MusicTrack | undefined;
  defaultFor(audience: Audience): MusicTrack | undefined;
  pathOf(track: MusicTrack): string;
}
