import type { Audience } from '../../domain/project/Audience.ts';
import type { MusicTrack } from '../../domain/music/MusicTrack.ts';

/** The bundled music tracks: each by id, those suiting an audience, the default for an audience, and where its audio file is. */
export interface MusicLibrary {
  tracks(): readonly MusicTrack[];
  track(id: string): MusicTrack | undefined;
  tracksFor(audience: Audience): readonly MusicTrack[];
  defaultFor(audience: Audience): MusicTrack | undefined;
  pathOf(track: MusicTrack): string;
}
