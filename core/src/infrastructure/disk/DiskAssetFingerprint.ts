import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AssetFingerprint } from '../../application/ports/AssetFingerprint.ts';
import type { MusicLibrary } from '../../application/ports/MusicLibrary.ts';
import type { VideoProps } from '../../domain/timeline/VideoProps.ts';
import { soundFile } from '../../domain/video/SoundTrack.ts';
import { projectFiles } from '../render/projectFiles.ts';

/** `music`: the pack the render stages tracks from; `publicFolder`: where the sound effects are (the package public folder). */
export type FingerprintSources = Readonly<{ music?: MusicLibrary; publicFolder: string }>;

type Media = Readonly<{ at: string; from: string }>;

const sha1 = (data: string | Buffer): string => createHash('sha1').update(data).digest('hex');

// A missing file (a voice the render will report) counts as `missing`, so it differs from any content.
async function lineOf(media: Media): Promise<string> {
  const content = await readFile(media.from).catch(() => undefined);
  return `${media.at} ${content === undefined ? 'missing' : sha1(content)}`;
}

/** Hashes the content of the very files the render stages for the props (as `projectFiles` picks them) and of their sound effects. */
export class DiskAssetFingerprint implements AssetFingerprint {
  readonly #sources: FingerprintSources;

  constructor(sources: FingerprintSources) {
    this.#sources = sources;
  }

  async of(folder: string, props: VideoProps): Promise<string> {
    const { music, publicFolder } = this.#sources;
    const sounds = [...new Set(props.soundEffects.map(({ sound }) => soundFile(sound)))].map((at) => ({ at, from: join(publicFolder, at) }));
    const media = [...projectFiles(props, folder, music), ...sounds].sort((one, other) => one.at.localeCompare(other.at));
    const lines = await Promise.all(media.map(lineOf));
    return sha1(lines.join('\n'));
  }
}
