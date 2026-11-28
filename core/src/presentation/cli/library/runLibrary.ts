import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { libraryModule, readLibrary } from './buildLibrary.ts';

// `npm run library`: reads core/library/props and writes the generated module the bundle imports.
const LIBRARY = fileURLToPath(new URL('../../../../library/props', import.meta.url));
const GENERATED = fileURLToPath(new URL('../../props/library/propLibrary.generated.ts', import.meta.url));

try {
  const assets = await readLibrary(LIBRARY);
  await writeFile(GENERATED, libraryModule(assets));
  console.log(`biblioteca de objetos: ${assets.length} item(ns) → ${GENERATED}`);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
