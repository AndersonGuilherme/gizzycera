import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogSource } from '../../../src/presentation/cli/composition/catalog.ts';
import { VECTOR_BACKGROUNDS } from '../../../src/domain/scenario/BackgroundSource.ts';
import { SOUND_EFFECTS } from '../../../src/domain/script/Line.ts';
import { EFFECT_TYPES } from '../../../src/domain/script/SceneElements.ts';
import { CATALOG_KINDS } from '../../../src/application/ports/Catalog.ts';
import { backgroundItem } from '../../../src/presentation/catalog/registryItems.ts';
import { PROP_ASSETS } from '../../../src/presentation/props/propLibrary.ts';
import { ANIMAL_LIBRARY } from '../../../src/presentation/rigs/animals/animalLibrary.ts';

const inPackage = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

async function jsonIds(folder: string): Promise<string[]> {
  return (await readdir(inPackage(folder))).filter((file) => file.endsWith('.json')).map((file) => basename(file, '.json'));
}

const sorted = (ids: readonly string[]) => [...ids].sort();
const musicIds = async () => (JSON.parse(await readFile(inPackage('library/music/manifest.json'), 'utf8')) as { tracks: { id: string }[] }).tracks.map(({ id }) => id);

// The "never drifts" guarantee: every item of every registry is in the catalog, and nothing else is.
test('the catalog lists every id of every registry, each kind exactly once', async () => {
  const items = await catalogSource().items();
  const idsOf = (kind: string) => sorted(items.filter((item) => item.kind === kind).map(({ id }) => id));
  const eras = await Promise.all(['past', 'present', 'future'].map((era) => jsonIds(`casts/presets/${era}`)));
  assert.deepEqual(idsOf('character'), sorted(eras.flat()));
  assert.deepEqual(idsOf('creature'), sorted(await jsonIds('casts/presets/creatures')));
  assert.deepEqual(idsOf('animal'), sorted(ANIMAL_LIBRARY.map(({ id }) => id)));
  assert.deepEqual(idsOf('prop'), sorted(PROP_ASSETS.map(({ id }) => id)));
  assert.deepEqual(idsOf('background'), sorted(VECTOR_BACKGROUNDS));
  assert.deepEqual(idsOf('scene'), sorted(await jsonIds('presets/scenes')));
  assert.equal(idsOf('interaction').length, 8);
  assert.deepEqual(idsOf('effect'), sorted(EFFECT_TYPES));
  assert.deepEqual(idsOf('sound'), sorted(SOUND_EFFECTS));
  assert.deepEqual(idsOf('music'), sorted(await musicIds()));
  assert.equal(items.length, eras.flat().length + (await jsonIds('casts/presets/creatures')).length + ANIMAL_LIBRARY.length
    + PROP_ASSETS.length + VECTOR_BACKGROUNDS.length + (await jsonIds('presets/scenes')).length + 8 + EFFECT_TYPES.length
    + SOUND_EFFECTS.length + (await musicIds()).length);
});

test('every catalog item has both names, a group with both names and tags, and the era of a character', async () => {
  const items = await catalogSource().items();
  const named = (names: { 'pt-BR': string; en: string }) => names['pt-BR'] !== '' && names.en !== '';
  for (const item of items) {
    assert.ok(named(item.names), `${item.kind}/${item.id}: names`);
    assert.ok(item.group !== '' && named(item.groupNames), `${item.kind}/${item.id}: group`);
    assert.ok(item.tags['pt-BR'].length + item.tags.en.length > 0, `${item.kind}/${item.id}: tags`);
  }
  const bia = items.find((item) => item.kind === 'character' && item.id === 'bia')!;
  assert.equal(bia.group, 'present');
  const castle = items.find((item) => item.kind === 'background' && item.id === 'medieval-castle')!;
  assert.deepEqual(castle.names, { 'pt-BR': 'castelo medieval', en: 'medieval castle' });
  assert.ok(castle.palette && castle.colors.every((slot) => castle.palette![slot]?.startsWith('#')));
  const ball = items.find((item) => item.kind === 'prop' && item.id === 'ball');
  assert.ok(ball === undefined || ball.size !== undefined);
});

test('the daily-life backgrounds are their own catalog group, named in both languages', () => {
  const kitchen = backgroundItem('kitchen');
  assert.equal(kitchen.group, 'routine');
  assert.deepEqual(kitchen.groupNames, { 'pt-BR': 'cotidiano', en: 'daily life' });
  assert.deepEqual(backgroundItem('bathroom').names, { 'pt-BR': 'banheiro', en: 'bathroom' });
  for (const background of ['bus-interior', 'bus-stop', 'town-square'] as const) assert.equal(backgroundItem(background).group, 'routine', background);
  assert.deepEqual(backgroundItem('town-square').names, { 'pt-BR': 'praça', en: 'town square' });
  for (const background of ['sports-court', 'stadium-stands', 'tv-studio', 'arcade'] as const) assert.equal(backgroundItem(background).group, 'routine', background);
  assert.deepEqual(backgroundItem('tv-studio').names, { 'pt-BR': 'estúdio de TV', en: 'TV studio' });
});

test('the Bologna backgrounds are in the past group and named in both languages', () => {
  for (const [id, pt, en] of [
    ['bologna-street', 'rua de Bolonha', 'Bologna street'],
    ['medieval-house', 'casa medieval', 'medieval house'],
    ['medieval-workshop', 'oficina medieval', 'medieval workshop'],
    ['medieval-study', 'sala de estudo medieval', 'medieval study'],
    ['bologna-square', 'praça de Bolonha', 'Bologna square'],
    ['workshop-school', 'oficina-escola', 'workshop school'],
    ['well-courtyard', 'pátio do poço', 'well courtyard'],
    ['ditch-lane', 'rua da vala', 'ditch lane'],
    ['convent-hall', 'sala capitular do convento', 'convent chapter room'],
    ['field-plots', 'campo de oito canteiros', 'eight-bed field'],
    ['field-pair', 'campo de dois canteiros', 'two-bed field'],
    ['grain-shed', 'galpão de grãos', 'grain shed'],
  ] as const) {
    assert.equal(backgroundItem(id).group, 'past');
    assert.deepEqual(backgroundItem(id).names, { 'pt-BR': pt, en });
  }
  assert.equal(backgroundItem('archive-room').group, 'present-future');
  assert.deepEqual(backgroundItem('archive-room').names, { 'pt-BR': 'arquivo municipal', en: 'municipal archive' });
});

// The site's committed catalog (site/catalog/catalog.json, written by `gizzy catalog`) lists what the registries have:
// an item added or removed without running `npm run catalog -- ../site/catalog` fails here.
test('the site catalog lists the same items as the registries (run `npm run catalog -- ../site/catalog` after a change)', async () => {
  const site = JSON.parse(await readFile(inPackage('../site/catalog/catalog.json'), 'utf8')) as readonly { kind: string; id: string }[];
  const keys = (items: readonly { kind: string; id: string }[]) => sorted(items.map(({ kind, id }) => `${kind}/${id}`));
  assert.deepEqual(keys(site), keys(await catalogSource().items()));
});

test('a music entry has its names, moods, seconds, audiences, licence and source; its preview is the first 20 s of its file', async () => {
  const items = await catalogSource().items();
  const farmyard = items.find((item) => item.kind === 'music' && item.id === 'lively-farmyard')!;
  assert.deepEqual(farmyard.names, { 'pt-BR': 'Fazendinha animada', en: 'Lively farmyard' });
  assert.deepEqual(farmyard.moods, { 'pt-BR': ['alegre', 'brincalhona'], en: ['happy', 'playful'] });
  assert.deepEqual([farmyard.seconds, farmyard.audiences, farmyard.licence, farmyard.source], [99.07, ['general', 'kids'], 'CC0-1.0', 'FreePD']);
  assert.ok('listen' in farmyard && farmyard.listen.file.endsWith('library/music/lively-farmyard.ogg') && farmyard.listen.seconds === 20);
  const boing = items.find((item) => item.kind === 'sound' && item.id === 'boing')!;
  assert.deepEqual([boing.group, boing.licence, 'listen' in boing && boing.listen.seconds], ['comedy', 'own', undefined]);
});

// The site page (site/catalog.js) has a filter button and a name for every kind, and every preview it plays is there.
test('the site catalog page knows every kind, and every listed preview and thumbnail is in the site folder', async () => {
  const page = await readFile(inPackage('../site/catalog.js'), 'utf8');
  assert.equal(page.match(/const KINDS = (\[[^\]]*\])/)![1], JSON.stringify(CATALOG_KINDS).replaceAll('"', "'").replaceAll(',', ', '));
  const site = JSON.parse(await readFile(inPackage('../site/catalog/catalog.json'), 'utf8')) as readonly { kind: string; thumb?: string; audio?: string }[];
  const files = site.map((entry) => (entry.thumb ?? entry.audio)!.replace(/\?v=.*/, ''));
  await Promise.all(files.map((file) => readFile(inPackage(`../site/catalog/${file}`))));
  assert.ok(site.filter((entry) => entry.kind === 'music').every((entry) => entry.audio?.startsWith('audio/')));
});

test('every interaction kind has an entry with pt-BR and English names and a look that carries its fixture', async () => {
  const items = (await catalogSource().items()).filter((item) => item.kind === 'interaction');
  assert.deepEqual(items.map(({ id }) => id), ['tickle', 'poke', 'touch', 'pat', 'high-five', 'hold-hands', 'hug', 'sneeze-elbow']);
  assert.ok(items.every((item) => item.names['pt-BR'] && item.names.en && 'look' in item && typeof item.look.frame === 'number'));
  assert.deepEqual(items.find(({ id }) => id === 'hug')!.names, { 'pt-BR': 'abraço', en: 'hug' });
  const sneeze = items.find(({ id }) => id === 'sneeze-elbow')!;
  assert.deepEqual([sneeze.group, sneeze.groupNames], ['gesture', { 'pt-BR': 'gestos', en: 'gestures' }]);
});
