import { resolve } from 'node:path';
import { UsageError } from '../usage.ts';

const USAGE = 'uso: gizzy catalog <pasta-de-saida> (por exemplo: npm run catalog -- ../site/catalog)';

// One line per thumbnail or preview made, numbered: a full run makes one for every item of the library.
function progress(): (path: string) => void {
  let done = 0;
  return (path) => {
    done += 1;
    console.log(`${path.endsWith('.mp3') ? 'prévia' : 'miniatura'} ${done}: ${path}`);
  };
}

/** `gizzy catalog <pasta>`: the thumbnails (and audio previews) of every library item and `catalog.json`, for the site's catalog. */
export async function catalogCommand([folder, ...rest]: readonly string[]): Promise<void> {
  if (!folder || rest.length > 0 || folder.startsWith('--')) throw new UsageError(USAGE);
  const { buildCatalog } = await import('../composition/catalog.ts');
  const output = resolve(folder);
  const index = await buildCatalog().run(output, progress());
  console.log(`catálogo: ${index.length} item(ns) → ${output}/catalog.json`);
}
