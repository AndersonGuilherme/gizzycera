import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import type { StoryScreen } from '../../../src/domain/script/StoryScreens.ts';

// Render guard for the phone's status, photo and sheet: the screens written without them draw exactly as they did
// before (the baseline was made with the code from before them); run with UPDATE_BASELINE=1 only after a deliberate change.
const BASELINE = fileURLToPath(new URL('../../fixtures/render/story-screens.html', import.meta.url));
const SIXTY = 'Eu juro que vi o Fofo correndo atras da pipa no parque agora.'.slice(0, 60);
const SCREENS: readonly StoryScreen[] = [
  { kind: 'phone', owner: 'Vovó Lia', notification: { app: 'Recado', text: SIXTY }, bubbles: [{ from: 'them', text: SIXTY }, { from: 'me', text: 'Oi!' }] },
  { kind: 'phone', video: { title: 'A pipa mais alta do bairro' }, side: 'left' },
  { kind: 'phone' },
  { kind: 'message', from: 'Nina', text: SIXTY },
  { kind: 'news', source: 'Jornal do Bairro', headline: 'Pipa gigante assusta passarinhos' },
];
const VIEWS = ['16:9', '9:16'].flatMap((aspect) => SCREENS.map((screen) => ({ aspect, screen })));

async function markupModule(): Promise<typeof import('../../support/screenMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/screen-markup/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/screenMarkup.tsx', import.meta.url));
  const out = `${folder}screenMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

test('the story screens without a status, a photo or a sheet draw exactly as the committed baseline', async () => {
  const { screenMarkup } = await markupModule();
  const drawn = VIEWS.flatMap(({ aspect, screen }) => [0, 20].map((frame) => `<!-- ${aspect} ${screen.kind} ${frame} -->\n${screenMarkup(screen, aspect, frame).screenHtml}`)).join('\n');
  if (process.env.UPDATE_BASELINE === '1') writeFileSync(BASELINE, `${drawn}\n`);
  assert.equal(drawn, readFileSync(BASELINE, 'utf8').trimEnd(), 'a screen without the new fields changed: compare with the baseline');
});
