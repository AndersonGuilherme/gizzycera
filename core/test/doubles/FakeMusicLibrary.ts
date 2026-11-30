import type { MusicLibrary } from '../../src/application/ports/MusicLibrary.ts';
import type { Audience } from '../../src/domain/project/Audience.ts';
import type { MusicTrack } from '../../src/domain/music/MusicTrack.ts';

function track(id: string, audiences: readonly Audience[], defaultFor?: readonly Audience[]): MusicTrack {
  return {
    id, names: { 'pt-BR': id, en: id }, moods: ['happy'], seconds: 60, loopable: true, audiences, ...(defaultFor ? { defaultFor } : {}),
    file: `${id}.ogg`, source: 'FreePD', licence: 'CC0-1.0', sha256: '0'.repeat(64),
  };
}

/** A small pack: `sunny-day` (default for general), `bunny-hop` (default for kids), `dark-cave` (general only). */
export const FAKE_TRACKS: readonly MusicTrack[] = [
  track('sunny-day', ['general', 'kids'], ['general']),
  track('bunny-hop', ['general', 'kids'], ['kids']),
  track('dark-cave', ['general']),
];

export class FakeMusicLibrary implements MusicLibrary {
  readonly #tracks: readonly MusicTrack[];
  readonly #folder: string;

  constructor(tracks: readonly MusicTrack[] = FAKE_TRACKS, folder = '/pack') {
    this.#tracks = tracks;
    this.#folder = folder;
  }

  tracks(): readonly MusicTrack[] {
    return this.#tracks;
  }

  track(id: string): MusicTrack | undefined {
    return this.#tracks.find((candidate) => candidate.id === id);
  }

  tracksFor(audience: Audience): readonly MusicTrack[] {
    return this.#tracks.filter((candidate) => candidate.audiences.includes(audience));
  }

  defaultFor(audience: Audience): MusicTrack | undefined {
    return this.#tracks.find((candidate) => candidate.defaultFor?.includes(audience));
  }

  pathOf(found: MusicTrack): string {
    return `${this.#folder}/${found.file}`;
  }
}
