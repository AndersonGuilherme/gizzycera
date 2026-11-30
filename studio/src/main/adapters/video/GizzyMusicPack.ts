import type { MusicPack, PackTrack } from '../../ports/MusicPack.ts';
import { coreMain } from '../media/mediaModules.ts';

/** Core's music pack (its manifest, read once by core), with each track's audio file in core's library folder. */
export class GizzyMusicPack implements MusicPack {
  async tracks(): Promise<readonly PackTrack[]> {
    const library = (await coreMain()).musicLibrary();
    return library.tracks().map((track) => {
      const { id, names, moods, seconds, audiences, defaultFor } = track;
      return { id, names, moods, seconds, audiences, ...(defaultFor ? { defaultFor } : {}), path: library.pathOf(track) };
    });
  }

  async folder(): Promise<string> {
    return (await coreMain()).musicFolder();
  }
}
