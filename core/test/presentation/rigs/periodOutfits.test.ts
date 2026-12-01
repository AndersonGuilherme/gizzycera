import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { POSES } from '../../../src/domain/cast/PoseAndExpression.ts';
import { Wardrobe, type OutfitName } from '../../../src/domain/character/wardrobe/Wardrobe.ts';

const PERIOD: readonly OutfitName[] = ['tunic-over-hoodie', 'mantle-dress', 'leather-apron', 'scholar-robe', 'dominican-habit', 'short-tunic', 'office-badge'];
// The top of the shoes' curve: a hem lower than this would hide the feet.
const SHOE_TOP = 556;
const AUTO = { main: 'auto', accent: 'auto' };

/** The markup module, bundled from its JSX (node runs no .tsx) next to the packages it imports. */
async function markupModule(): Promise<typeof import('../../support/gizzyMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/gizzy-outfits/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/gizzyMarkup.tsx', import.meta.url));
  const out = `${folder}gizzyMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

test('the period outfits are drawn: every one has its drawing and a hem that clears the shoes', async () => {
  const { outfitHem } = await markupModule();
  for (const outfit of PERIOD) {
    const hem = outfitHem(outfit);
    // A torso's hem curve dips 9 units below its hem line.
    assert.ok(hem !== undefined && hem + 9 <= SHOE_TOP, `${outfit} hem ${hem}`);
  }
});

test('every colour of each period outfit\'s palette is read by its drawing, in every pose', async () => {
  const { gizzyMarkup } = await markupModule();
  const drawings = PERIOD.map((outfit) => ({ outfit, palette: Wardrobe.palette(outfit, AUTO), drawn: POSES.map((pose) => gizzyMarkup({ outfit }, pose)) }));
  const colors = drawings.flatMap(({ outfit, palette, drawn }) => Object.entries(palette).map(([key, color]) => ({ outfit, key, color, drawn })));
  for (const { outfit, key, color, drawn } of colors) assert.ok(drawn.every((markup) => markup.includes(color)), `${outfit}.${key} ${color}`);
});

test('the tunic over the hoodie: the tunic\'s own sleeve reaches the elbow over the grey sleeve, in every pose', async () => {
  const { gizzyMarkup } = await markupModule();
  const { main, secondary } = Wardrobe.palette('tunic-over-hoodie', AUTO);
  for (const pose of POSES) {
    const markup = gizzyMarkup({ outfit: 'tunic-over-hoodie' }, pose);
    const sleeves = (color: string) => (markup.match(new RegExp(`<rect[^>]*fill="${color}"`, 'g')) ?? []).length;
    assert.ok(sleeves(main) >= 2 && sleeves(secondary) >= 4, `${pose}: ${sleeves(main)} tunic, ${sleeves(secondary)} hoodie sleeve pieces`);
  }
});

test('a creature without clothes draws no over-sleeve', async () => {
  const { gizzyMarkup } = await markupModule();
  const { main } = Wardrobe.palette('tunic-over-hoodie', AUTO);
  assert.equal((gizzyMarkup({ outfit: 'tunic-over-hoodie', species: 'ghost' }).match(new RegExp(`<rect[^>]*fill="${main}"`, 'g')) ?? []).length, 0);
});

test('the badge card is blank: no text anywhere, only the card and a plain band', async () => {
  const { gizzyMarkup } = await markupModule();
  const markup = gizzyMarkup({ outfit: 'office-badge' });
  assert.doesNotMatch(markup, /<text|<tspan|<foreignObject/);
  assert.match(markup, /data-part="badge"/);
});
