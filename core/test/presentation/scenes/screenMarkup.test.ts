import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import type { StoryScreen } from '../../../src/domain/script/StoryScreens.ts';

async function markupModule(): Promise<typeof import('../../support/screenMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/screen-markup/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/screenMarkup.tsx', import.meta.url));
  const out = `${folder}screenMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

const CASES: ReadonlyArray<Readonly<{ screen: StoryScreen; texts: readonly string[] }>> = [
  {
    screen: { kind: 'phone', owner: 'Vovó Lia', bubbles: [{ from: 'them', text: 'Cadê você?' }, { from: 'me', text: 'Já cheguei!' }], notification: { app: 'Recado', text: 'Chegou uma pipa' }, video: { title: 'Pipa no céu' } },
    texts: ['Vovó Lia', 'Cadê você?', 'Já cheguei!', 'Recado', 'Chegou uma pipa', 'Pipa no céu'],
  },
  { screen: { kind: 'message', from: 'Nina', text: 'Vem logo!' }, texts: ['Nina', 'Vem logo!'] },
  { screen: { kind: 'news', source: 'Jornal do Bairro', headline: 'Pipa gigante alegra o parque' }, texts: ['Jornal do Bairro', 'Pipa gigante alegra o parque'] },
];
const textOf = (html: string): string => html.replace(/<\/div><div>/g, ' ').replace(/<[^>]+>/g, '|');

/** The element of the camera plane (the one with a transform origin at the centre), cut out by balancing its divs. */
function cameraPlaneOf(html: string): string {
  const mark = html.indexOf('transform-origin:50% 50%');
  const start = html.lastIndexOf('<div', mark);
  const tags = [...html.slice(start).matchAll(/<div|<\/div>/g)];
  const depths = tags.map((_tag, index) => tags.slice(0, index + 1).filter((tag) => tag[0] === '<div').length - tags.slice(0, index + 1).filter((tag) => tag[0] !== '<div').length);
  const last = tags[depths.indexOf(0)];
  return last ? html.slice(start, start + last.index + 6) : '';
}

const EACH = CASES.flatMap(({ screen, texts }) => ['16:9', '9:16'].map((aspect) => ({ screen, texts, aspect })));

for (const { screen, texts, aspect } of EACH) {
  test(`the ${screen.kind} screen in ${aspect}: each text once, outside the camera plane, no brightness filter`, async () => {
    const { screenMarkup } = await markupModule();
    const { screenHtml, sceneHtml } = screenMarkup(screen, aspect);
    const visible = textOf(screenHtml);
    for (const text of texts) assert.equal(visible.split(text).length - 1, 1, `${text}: ${visible}`);
    const plane = cameraPlaneOf(sceneHtml);
    assert.ok(plane.length > 0 && texts.every((text) => textOf(sceneHtml).includes(text)));
    for (const text of texts) assert.ok(!textOf(plane).includes(text), `${text} moves with the camera`);
    assert.ok(!/brightness/.test(screenHtml));
  });
}

test('the entrance slides up 30 px over 9 frames and never fades', async () => {
  const { screenMarkup } = await markupModule();
  const [first] = CASES;
  const start = screenMarkup(first!.screen, '16:9', 0).screenHtml;
  const end = screenMarkup(first!.screen, '16:9', 9).screenHtml;
  assert.match(start, /translateY\(30px\)/);
  assert.match(end, /translateY\(0px\)/);
  assert.ok(![start, end].some((html) => /opacity:\s*0/.test(html)));
});
