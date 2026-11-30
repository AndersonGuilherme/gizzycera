import { basename, extname } from 'node:path';
import { OWN_MUSIC_FOLDER } from '../../../shared/music.ts';

// The chosen name as a plain file name: no accents, lower case, anything but letters, digits, `_` and `-` as one `-`.
function stemOf(name: string, extension: string): string {
  const stem = basename(name).slice(0, basename(name).length - extension.length);
  const plain = stem.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return plain || 'music';
}

type Name = Readonly<{ stem: string; extension: string }>;

async function free(name: Name, taken: (file: string) => Promise<boolean>, count: number): Promise<string> {
  const file = `${OWN_MUSIC_FOLDER}/${name.stem}${count === 1 ? '' : `-${count}`}${name.extension}`;
  return (await taken(file)) ? free(name, taken, count + 1) : file;
}

/** Where the copy of an own music file goes in the project: `music/<name>.<format>`, `-2`, `-3`… while the name is taken. */
export function ownMusicFile(name: string, taken: (file: string) => Promise<boolean>): Promise<string> {
  const extension = extname(basename(name)).toLowerCase();
  return free({ stem: stemOf(name, extension), extension }, taken, 1);
}
