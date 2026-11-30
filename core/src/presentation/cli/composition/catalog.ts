// Part of the composition point (see composition.ts): the public catalog of the library (`gizzy catalog <pasta>`).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { CatalogItem, CatalogSource } from '../../../application/ports/Catalog.ts';
import { BuildCatalog } from '../../../application/use-cases/BuildCatalog.ts';
import { DiskScriptMaterials } from '../../../infrastructure/ai/script/DiskScriptMaterials.ts';
import { SOUND_EFFECTS } from '../../../domain/script/Line.ts';
import { soundFile } from '../../../domain/video/SoundTrack.ts';
import { DiskCatalogStore } from '../../../infrastructure/disk/DiskCatalogStore.ts';
import { DiskMusicLibrary } from '../../../infrastructure/music/DiskMusicLibrary.ts';
import { headlessShellIn } from '../../../infrastructure/render/browserLocation.ts';
import { FfmpegAudioPreviewer } from '../../../infrastructure/render/FfmpegAudioPreviewer.ts';
import { RemotionCatalog } from '../../../infrastructure/render/RemotionCatalog.ts';
import { musicItem, soundItem } from '../../catalog/audioItems.ts';
import { presetItems, type CastShelf } from '../../catalog/presetItems.ts';
import { interactionItems } from '../../catalog/interactionItems.ts';
import { registryItems } from '../../catalog/registryItems.ts';
import { PROP_ASSETS } from '../../props/propLibrary.ts';
import { ANIMAL_LIBRARY } from '../../rigs/animals/animalLibrary.ts';

const PACKAGE_FOLDER = fileURLToPath(new URL('../../../..', import.meta.url));
const inPackage = (path: string) => fileURLToPath(new URL(`../../../../${path}`, import.meta.url));
const SHELVES: readonly CastShelf[] = ['past', 'present', 'future', 'creatures'];

// The stage fixtures the interaction thumbnails are drawn from (the same files the contact sheet is rendered from).
const readFixture = (name: string) => JSON.parse(readFileSync(inPackage(`test/fixtures/stage/interactions/${name}.json`), 'utf8')) as Record<string, unknown>;

// One reader per shelf, so each ready character keeps the shelf it came from (its era, or the creatures).
const materialsOf = (casts: readonly string[]) => new DiskScriptMaterials({ formats: inPackage('formats'), casts, scenes: inPackage('presets/scenes') });

async function presets(): Promise<CatalogItem[]> {
  const shelves = await Promise.all(SHELVES.map(async (shelf) => [shelf, await materialsOf([inPackage(`casts/presets/${shelf}`)]).castPresets()] as const));
  return presetItems(shelves, await materialsOf([]).scenePresets());
}

// The script sounds (their bundled files) and the tracks of the music pack.
function audioItems(): CatalogItem[] {
  const music = new DiskMusicLibrary(inPackage('library/music'));
  const sounds = SOUND_EFFECTS.map((sound) => soundItem(sound, inPackage(`public/${soundFile(sound)}`)));
  return [...sounds, ...music.tracks().map((track) => musicItem(track, music.pathOf(track)))];
}

/**
 * Every item of the real registries: the ready characters and scenes on disk, the props, animals, backgrounds and
 * effects, the sounds and the music.
 */
export function catalogSource(): CatalogSource {
  return { items: async () => [...(await presets()), ...registryItems(PROP_ASSETS, ANIMAL_LIBRARY), ...interactionItems(readFixture), ...audioItems()] };
}

// The thumbnails have their own Remotion entry point (one small composition), bundled once per run.
const THUMBNAILS = {
  entryPoint: fileURLToPath(new URL('../../remotion/catalog/index.ts', import.meta.url)),
  publicFolder: inPackage('public'),
  browserExecutable: headlessShellIn(PACKAGE_FOLDER),
};

/** The catalog builder: the registries, their thumbnails as webp, the audio previews as mp3 and `catalog.json`. */
export function buildCatalog(): BuildCatalog {
  const renderer = new RemotionCatalog(THUMBNAILS);
  return new BuildCatalog({ source: catalogSource(), renderer, previewer: new FfmpegAudioPreviewer(), store: new DiskCatalogStore() });
}
