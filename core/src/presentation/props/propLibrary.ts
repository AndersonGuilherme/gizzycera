import { GENERATED_PROP_ASSETS } from './library/propLibrary.generated.ts';
import type { PropAsset } from './PropArt.ts';

/** Every drawn item of the library (built from `core/library/props` by `npm run library`), sorted by id. */
export const PROP_ASSETS: readonly PropAsset[] = GENERATED_PROP_ASSETS;

const BY_ID = new Map(PROP_ASSETS.map((asset) => [asset.id, asset]));

export function propAsset(id: string): PropAsset | undefined {
  return BY_ID.get(id);
}
