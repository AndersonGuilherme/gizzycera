import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const SCENE = { type: 'series-title', name: 'Fofo e a Turma', question: 'Um espirro pode salvar a festa?' } as const;

/** The markup module, bundled from its JSX (node runs no .tsx), as `stageRenderBaseline.test.ts` does. */
async function markupModule(): Promise<typeof import('../../support/seriesTitleMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/series-title-markup/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/seriesTitleMarkup.tsx', import.meta.url));
  const out = `${folder}seriesTitleMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

const below = (value: number): boolean => value < 1;

/** The visible text: a wrapped text is one `div` per line, read back as one line of words. */
const textOf = (html: string): string => html.replace(/<\/div><div>/g, ' ').replace(/<[^>]+>/g, '');

const ASPECTS = ['16:9', '9:16'];
const FRAMES = [0, 20];
const CASES = ASPECTS.flatMap((aspect) => FRAMES.map((frame) => ({ aspect, frame })));

for (const { aspect, frame } of CASES) {
  test(`the title card at frame ${frame} in ${aspect} draws the name, the question and the emblem`, async () => {
    const { seriesTitleMarkup } = await markupModule();
    const html = seriesTitleMarkup(SCENE, aspect, frame);
    assert.ok(textOf(html).includes('Fofo e a Turma'));
    assert.ok(textOf(html).includes('Um espirro pode salvar a festa?'));
    assert.ok(html.includes('<svg'));
  });
}

for (const aspect of ASPECTS) {
  test(`the card has no fade at frame 20 in ${aspect}: the background is opaque`, async () => {
    const { seriesTitleMarkup } = await markupModule();
    const html = seriesTitleMarkup(SCENE, aspect, 20);
    const opacities = [...html.matchAll(/opacity:\s*([0-9.]+)/g)].map((match) => Number(match[1]));
    assert.deepEqual(opacities.filter(below), []);
    assert.match(html, /background:#1d3557/);
  });
}
