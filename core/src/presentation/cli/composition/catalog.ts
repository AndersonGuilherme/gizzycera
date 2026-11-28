// Part of the composition point (see composition.ts): the public catalog of the library (`gizzy catalog <pasta>`).
import { fileURLToPath } from 'node:url';
import type { CatalogItem, CatalogSource } from '../../../application/ports/Catalog.ts';
import { BuildCatalog } from '../../../application/use-cases/BuildCatalog.ts';
import { DiskScriptMaterials } from '../../../infrastructure/ai/script/DiskScriptMaterials.ts';
import { DiskCatalogStore } from '../../../infrastructure/disk/DiskCatalogStore.ts';
import { headlessShellIn } from '../../../infrastructure/render/browserLocation.ts';
import { RemotionCatalog } from '../../../infrastructure/render/RemotionCatalog.ts';
import { presetItems, type CastShelf } from '../../catalog/presetItems.ts';
import { registryItems } from '../../catalog/registryItems.ts';
import { PROP_ASSETS } from '../../props/propLibrary.ts';
import { ANIMAL_LIBRARY } from '../../rigs/animals/animalLibrary.ts';

const PACKAGE_FOLDER = fileURLToPath(new URL('../../../..', import.meta.url));
const inPackage = (path: string) => fileURLToPath(new URL(`../../../../${path}`, import.meta.url));
const SHELVES: readonly CastShelf[] = ['past', 'present', 'future', 'creatures'];

// One reader per shelf, so each ready character keeps the shelf it came from (its era, or the creatures).
const materialsOf = (casts: readonly string[]) => new DiskScriptMaterials({ formats: inPackage('formats'), casts, scenes: inPackage('presets/scenes') });

async function presets(): Promise<CatalogItem[]> {
  const shelves = await Promise.all(SHELVES.map(async (shelf) => [shelf, await materialsOf([inPackage(`casts/presets/${shelf}`)]).castPresets()] as const));
  return presetItems(shelves, await materialsOf([]).scenePresets());
}

/** Every item of the real registries: the ready characters and scenes on disk, the props, animals, backgrounds and effects. */
export function catalogSource(): CatalogSource {
  return { items: async () => [...(await presets()), ...registryItems(PROP_ASSETS, ANIMAL_LIBRARY)] };
}

// The thumbnails have their own Remotion entry point (one small composition), bundled once per run.
const THUMBNAILS = {
  entryPoint: fileURLToPath(new URL('../../remotion/catalog/index.ts', import.meta.url)),
  publicFolder: inPackage('public'),
  browserExecutable: headlessShellIn(PACKAGE_FOLDER),
};

/** The catalog builder: the registries, their thumbnails as webp and `catalog.json`. */
export function buildCatalog(): BuildCatalog {
  return new BuildCatalog({ source: catalogSource(), renderer: new RemotionCatalog(THUMBNAILS), store: new DiskCatalogStore() });
}
