import { join } from 'node:path';
import type { MusicPack, PackEffect, PackTrack } from '../../ports/MusicPack.ts';
import { coreMain } from '../media/mediaModules.ts';

/** Core's music pack (its manifest, read once by core), with each track's audio file in core's library folder; and its sound effects. */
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

  // Core's own list of the effects a script may ask for, each a bundled public/sounds/<id>.wav.
  async effects(): Promise<readonly PackEffect[]> {
    const [{ SOUND_EFFECTS }, folder] = await Promise.all([import('gizzycera-core/src/domain/sound/SoundEffectIds.ts'), this.effectsFolder()]);
    return SOUND_EFFECTS.map((id) => ({ id, path: join(folder, `${id}.wav`) }));
  }

  async effectsFolder(): Promise<string> {
    return join((await coreMain()).publicFolder(), 'sounds');
  }
}
