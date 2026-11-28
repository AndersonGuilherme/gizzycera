import { realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

/** A project file whose real place (after its links) is outside the project folder: never read nor copied. */
export class OutsideProjectError extends Error {}

const isInside = (folder: string, path: string): boolean => {
  const way = relative(folder, path);
  // "..notas.json" is a name inside the folder; only ".." itself, or a way that starts by going up, leaves it.
  const goesUp = way === '..' || way.startsWith(`..${sep}`);
  return way !== '' && !goesUp && !isAbsolute(way);
};

// The real path of a file that may not exist yet: its own when it exists (a link is followed), else its folder's plus its name.
function realOf(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    const parent = dirname(path);
    return parent === path ? path : join(realOf(parent), basename(path));
  }
}

/**
 * The real path of `file` (relative to the project `folder`, or absolute), refusing one that a link takes out of the
 * folder (`OutsideProjectError`, naming the file as given). A link to a folder of the project itself is fine.
 */
export function realPathInside(folder: string, file: string): string {
  const real = realOf(resolve(folder, file));
  if (!isInside(realOf(resolve(folder)), real)) throw new OutsideProjectError(`${file} leva para fora da pasta do projeto: não foi usado`);
  return real;
}
