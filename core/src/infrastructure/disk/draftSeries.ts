import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import type { ProjectFiles } from '../../application/ports/ProjectFolder.ts';
import { realPathInside } from './insideProject.ts';

// A project of a series names its series file in project.json (`../series/<name>.json`, at most one folder up). A draft is
// checked in a scratch folder, where that path finds nothing: the series file goes along with the draft, to the same
// place relative to it, so the draft loads as the project itself does.
type ProjectJson = Readonly<Record<string, unknown>>;

const seriesPathOf = (project: ProjectJson): string | undefined => (typeof project.series === 'string' ? project.series : undefined);

/**
 * The JSON of the series file the project names, read from the projects folder (never out of it, even through a link);
 * undefined without one, or when it is missing, broken or outside (the load then names the problem).
 */
export async function storedSeries(folder: string, project: ProjectJson): Promise<unknown> {
  const path = seriesPathOf(project);
  if (path === undefined) return undefined;
  const parent = dirname(resolve(folder));
  try {
    return JSON.parse(await readFile(realPathInside(parent, relative(parent, resolve(folder, path))), 'utf8'));
  } catch {
    return undefined;
  }
}

/** Writes the draft's series where its project.json points from `folder`, only inside the scratch `root`. */
export async function writeDraftSeries(root: string, folder: string, files: ProjectFiles): Promise<void> {
  const path = seriesPathOf(files.project);
  if (path === undefined || files.series === undefined) return;
  const target = resolve(folder, path);
  const inside = relative(root, target);
  if (inside.startsWith('..') || isAbsolute(inside)) return;
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, `${JSON.stringify(files.series, null, 2)}\n`);
}
