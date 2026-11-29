import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MusicLibrary } from '../../application/ports/MusicLibrary.ts';
import type { Audience } from '../../domain/project/Audience.ts';
import type { MusicTrack } from '../../domain/music/MusicTrack.ts';
import { musicManifestSchema } from '../schema/musicManifestSchema.ts';

/** Reads `<folder>/manifest.json`; the audio files sit beside it. */
export class DiskMusicLibrary implements MusicLibrary {
  readonly #folder: string;
  readonly #tracks: readonly MusicTrack[];

  constructor(folder: string) {
    this.#folder = folder;
    this.#tracks = musicManifestSchema.parse(JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'))).tracks;
  }

  tracks(): readonly MusicTrack[] {
    return this.#tracks;
  }

  track(id: string): MusicTrack | undefined {
    return this.#tracks.find((track) => track.id === id);
  }

  tracksFor(audience: Audience): readonly MusicTrack[] {
    return this.#tracks.filter((track) => track.audiences.includes(audience));
  }

  defaultFor(audience: Audience): MusicTrack | undefined {
    return this.#tracks.find((track) => track.defaultFor?.includes(audience));
  }

  pathOf(track: MusicTrack): string {
    return join(this.#folder, track.file);
  }
}
