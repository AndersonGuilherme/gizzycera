import type { VideoProps } from '../../domain/timeline/VideoProps.ts';

/**
 * The content of every media file the props refer to (voices, images, music, sound effects) as one digest: a file edited
 * in place under the same path changes it, though the props do not change.
 */
export interface AssetFingerprint {
  of(folder: string, props: VideoProps): Promise<string>;
}
