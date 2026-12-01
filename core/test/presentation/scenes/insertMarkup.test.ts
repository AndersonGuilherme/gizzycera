import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import type { InsertJson } from '../../../src/domain/script/Insert.ts';
import { DAY_ONE, P8_AFTER, P8_BEFORE } from '../../domain/insert/documentSamples.ts';

async function markupModule(): Promise<typeof import('../../support/insertMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/insert-markup/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/insertMarkup.tsx', import.meta.url));
  const out = `${folder}insertMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

const STRUCK: InsertJson = { paper: 'paper', document: { columns: ['Antes', 'Agora'], rows: [{ cells: [{ text: 'aumento de rendimento', struck: true }, { blank: true }] }] } };
const P8 = (document: InsertJson['document']): InsertJson => ({ paper: 'table', document });

for (const aspect of ['16:9', '9:16']) {
  test(`${aspect}: a struck cell keeps its words under a stroke, a blank cell draws a dashed place and no words`, async () => {
    const { insertMarkup } = await markupModule();
    const html = insertMarkup({ insert: STRUCK, since: 0 }, aspect, 30);
    assert.ok(html.includes('aumento de rendimento'));
    assert.ok(html.includes('stroke-linecap="round"'), 'the strike');
    assert.ok(html.includes('stroke-dasharray="10 8"'), 'the blank place');
    assert.doesNotMatch(html, /opacity:\s*0[;"]|filter:/, 'no fade, no brightness filter');
  });
}

test('the closing parchment writes its three hands in three inks, each leaning its own way', async () => {
  const { insertMarkup } = await markupModule();
  const html = insertMarkup({ insert: { paper: 'parchment', document: DAY_ONE }, since: 0 }, '16:9', 10);
  ['#3d2a17', '#1d3352', '#6a2416'].forEach((ink) => assert.ok(html.includes(`color:${ink}`), ink));
  ['skewX(-9deg)', 'skewX(-15deg)', 'skewX(5deg)'].forEach((slant) => assert.ok(html.includes(slant), slant));
});

test('P8: the beat writes the 6 on from the left over 12 frames (a clip, not a fade); the rest shows whole from the start', async () => {
  const { insertMarkup } = await markupModule();
  const changed = { insert: P8(P8_AFTER), since: 100, before: P8(P8_BEFORE) };
  const shares = (frame: number) => [...insertMarkup(changed, '16:9', frame).matchAll(/data-written="([\d.]+)"/g)].map((match) => Number(match[1]));
  assert.deepEqual(shares(100).filter((share) => share < 1), [0]);
  assert.deepEqual(shares(106).filter((share) => share < 1), [0.5]);
  assert.deepEqual(shares(112).filter((share) => share < 1), []);
  assert.equal(shares(100).length, shares(112).length);
});
