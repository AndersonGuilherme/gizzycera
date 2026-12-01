import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

async function markupModule(): Promise<typeof import('../../support/screenMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/dark-phone-markup/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/screenMarkup.tsx', import.meta.url));
  const out = `${folder}screenMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

// Off, the glass is near black inside an ink frame: alone it read as a black rectangle. Its frame gets a pale rim and
// the camera dot, so it reads as a phone that is off; a phone that is on keeps its frame as it was.
const RIM = 'border:6px solid #8c8499';

test('an off phone draws a pale rim and a camera dot around its black glass', async () => {
  const { screenMarkup } = await markupModule();
  for (const aspect of ['16:9', '9:16']) {
    const html = screenMarkup({ kind: 'phone', status: { dark: true } }, aspect).screenHtml;
    assert.ok(html.includes(RIM), aspect);
    assert.ok(html.includes('phone-camera'), aspect);
  }
});

test('a phone that is on has neither', async () => {
  const { screenMarkup } = await markupModule();
  const html = screenMarkup({ kind: 'phone', status: { battery: 40 } }, '9:16').screenHtml;
  assert.equal(html.includes(RIM) || html.includes('phone-camera'), false);
});
