import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { Framing, type FramingData } from '../../../src/domain/camera/Framing.ts';
import { Parallax } from '../../../src/domain/scenario/Parallax.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { ScenarioOnScreen } from '../../support/scenarioMarkup.tsx';

// A close shot zooms the background's middle layer (the floor) more than its back one (the walls): the floor's edge
// slides below the wall's foot and the black under the scene showed between them, like a letterbox bar. In a shot, the
// middle layer is also drawn under the back one at the back one's parallax, so that gap shows the floor instead.
const SCENE: ScenarioScene = { type: 'scenario', background: { vector: 'workshop-school' }, characters: [{ character: 'nina', position: 'left' }] };
const CAST = [{ id: 'nina', rig: 'gizzy', parameters: {} }] as const;
const SHOT: FramingData = { zoom: 2.2, x: 0.3, y: 0.4, rotation: 0 };

async function markupModule(): Promise<typeof import('../../support/scenarioMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/parallax-underlay/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/scenarioMarkup.tsx', import.meta.url));
  const out = `${folder}scenarioMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

const view = (shot?: FramingData): ScenarioOnScreen => ({ scene: SCENE, cast: CAST, aspect: '16:9', frame: 0, camera: { frame: 0, frames: 30 }, shot });
const count = (markup: string, text: string): number => markup.split(text).length - 1;
const back = (shot: FramingData) => `transform:${Parallax.offset(0, Framing.of(shot)).cssTransform()}`;

test('in a close shot the back layer\'s plane is drawn twice: the middle layer under it, then the back layer', async () => {
  const { scenarioMarkup } = await markupModule();
  assert.equal(count(scenarioMarkup(view(SHOT)), back(SHOT)), 2);
});

test('the wide (no shot, or a neutral one) draws each background layer once: one plane fewer than a close shot', async () => {
  const { scenarioMarkup } = await markupModule();
  const wide = scenarioMarkup(view());
  assert.equal(scenarioMarkup(view(Framing.neutral())), wide);
  assert.equal(count(wide, 'transform:'), count(scenarioMarkup(view(SHOT)), 'transform:') - 1);
});
