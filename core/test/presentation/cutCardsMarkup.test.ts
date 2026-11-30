import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { DEFAULT_LOOK } from '../../src/domain/series/Series.ts';
import { VideoClock } from '../../src/domain/video/VideoClock.ts';
import { props, segment } from '../domain/video/videoFixtures.ts';

/** The markup module, bundled from its JSX (node runs no .tsx), as `seriesTitleMarkup.test.ts` does. */
async function markupModule(): Promise<typeof import('../support/cutCardsMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../node_modules/.cache/cut-cards-markup/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../support/cutCardsMarkup.tsx', import.meta.url));
  const out = `${folder}cutCardsMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

const textOf = (html: string): string => html.replace(/<\/div><div>/g, ' ').replace(/<[^>]+>/g, '');
const CALL = 'O que acontece agora? Comenta!';
const CUT = { intro: { kind: 'part', text: 'Parte 2', seconds: 1.2 }, outro: { kind: 'call', text: CALL, seconds: 3 }, look: DEFAULT_LOOK } as const;
const PART = props([segment({ start: 0, totalDuration: 120 })], { width: 1080, height: 1920, cut: CUT });
const clock = VideoClock.forProps(PART);

test('the intro card shows "Parte 2" in the lead-in, over the look background, with the emblem', async () => {
  const { cutCardsMarkup } = await markupModule();
  const html = cutCardsMarkup(PART, 10);
  assert.ok(textOf(html).includes('Parte 2'));
  assert.match(html, /background:#1d3557/);
  assert.ok(html.includes('<svg'));
});

test('the call card shows on the last frame', async () => {
  const { cutCardsMarkup } = await markupModule();
  assert.ok(textOf(cutCardsMarkup(PART, clock.durationInFrames() - 1)).includes(CALL));
});

test('no card over the part itself', async () => {
  const { cutCardsMarkup } = await markupModule();
  assert.equal(cutCardsMarkup(PART, clock.toVideo(0)), '');
  assert.equal(cutCardsMarkup(PART, clock.toVideo(119)), '');
});

test('no card in a video that is not a cut', async () => {
  const { cutCardsMarkup } = await markupModule();
  const full = { ...PART };
  delete full.cut;
  assert.equal(cutCardsMarkup(full, 5), '');
});

test('the cards are static panels: no opacity below 1, the text only scales in', async () => {
  const { cutCardsMarkup } = await markupModule();
  const frames = [0, 3, 10, clock.toVideo(120), clock.durationInFrames() - 1];
  const opacities = frames.flatMap((frame) => [...cutCardsMarkup(PART, frame).matchAll(/opacity:\s*([0-9.]+)/g)].map((match) => Number(match[1])));
  assert.deepEqual(opacities.filter((value) => value < 1), []);
  assert.match(cutCardsMarkup(PART, 0), /scale\(0\.[0-9]+\)/);
  assert.doesNotMatch(cutCardsMarkup(PART, 10), /scale\(0\.[0-9]+\)/);
});
