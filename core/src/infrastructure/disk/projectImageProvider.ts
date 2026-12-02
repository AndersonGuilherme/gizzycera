import { readFile } from 'node:fs/promises';
import type { ImageProviderName } from '../../domain/ai/ImageProviderName.ts';
import { writeInside } from './atomicWrite.ts';
import { realPathInside } from './insideProject.ts';

/**
 * Sets the project's `imageProvider` in project.json (2-space JSON, atomically, never through a link out of the
 * project), keeping every other field; the file is not rewritten when it already names that provider.
 */
export async function keepProjectImageProvider(folder: string, provider: ImageProviderName): Promise<void> {
  const project = JSON.parse(await readFile(realPathInside(folder, 'project.json'), 'utf8')) as Record<string, unknown>;
  if (project.imageProvider === provider) return;
  await writeInside(folder, 'project.json', `${JSON.stringify({ ...project, imageProvider: provider }, null, 2)}\n`);
}
