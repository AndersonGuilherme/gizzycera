import { resolve } from 'node:path';
import type { ThumbnailJob } from '../../../application/ports/Catalog.ts';
import { UsageError } from '../usage.ts';

const USAGE = 'uso: gizzy catalog <pasta-de-saida> (por exemplo: npm run catalog -- ../site/catalog)';

// One line per item drawn, numbered: a full run draws every item of the library.
function progress(): (job: ThumbnailJob) => void {
  let done = 0;
  return ({ path }) => {
    done += 1;
    console.log(`miniatura ${done}: ${path}`);
  };
}

/** `gizzy catalog <pasta>`: the thumbnails of every library item and `catalog.json`, for the site's catalog. */
export async function catalogCommand([folder, ...rest]: readonly string[]): Promise<void> {
  if (!folder || rest.length > 0 || folder.startsWith('--')) throw new UsageError(USAGE);
  const { buildCatalog } = await import('../composition/catalog.ts');
  const output = resolve(folder);
  const index = await buildCatalog().run(output, progress());
  console.log(`catálogo: ${index.length} item(ns) → ${output}/catalog.json`);
}
