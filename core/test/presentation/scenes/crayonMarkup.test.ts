import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { CastMember } from '../../../src/presentation/scenes/SceneRegistry.ts';
import type { ScenarioOnScreen } from '../../support/scenarioMarkup.tsx';

// The crayon drawing of a scenario: paper under it, each background layer and each character in a crayon filter with a
// fixed seed, the warm palette and the ink outline; and a chalk scenario exactly as before.
async function markupModule(): Promise<typeof import('../../support/scenarioMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/crayon-markup/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/scenarioMarkup.tsx', import.meta.url));
  const out = `${folder}scenarioMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

const SCENE: ScenarioScene = {
  type: 'scenario', background: { vector: 'village' },
  characters: [{ character: 'nina', position: 'left' }], props: [{ prop: 'apple', id: 'apple', position: 'center' }],
};
const CAST: readonly CastMember[] = [{ id: 'nina', rig: 'gizzy', parameters: { hair: 'ponytail' } }];
const view = (drawing?: 'chalk' | 'crayon'): ScenarioOnScreen => ({ scene: SCENE, cast: CAST, aspect: '16:9', frame: 10, camera: { frame: 10, frames: 60 }, drawing });

test('a crayon scenario is drawn on paper, in crayon filters, in the warm palette and with ink lines', async () => {
  const { scenarioMarkup } = await markupModule();
  const drawn = scenarioMarkup(view('crayon'));
  assert.ok(drawn.includes('#fbf3e6'), 'paper');
  assert.ok(drawn.includes('feTurbulence') || drawn.includes('<feturbulence'), 'crayon filters');
  assert.ok(drawn.includes('#8cc3dc'), 'the tuned village sky');
  assert.ok(drawn.includes('stroke="#4a2a1e"'), 'ink outlines');
  assert.ok(!drawn.includes('stroke="#f3efe2"'), 'no chalk line left');
  assert.ok(drawn.includes('crayon-character-nina'), 'the character in its own filter');
  assert.ok(drawn.includes('crayon-prop-apple'), 'the prop in its own filter');
});

test('a crayon frame draws the same markup every time (fixed seeds)', async () => {
  const { scenarioMarkup } = await markupModule();
  assert.equal(scenarioMarkup(view('crayon')), scenarioMarkup(view('crayon')));
});

test('a chalk scenario has no crayon in it and draws as without a drawing style', async () => {
  const { scenarioMarkup } = await markupModule();
  const chalk = scenarioMarkup(view('chalk'));
  assert.equal(chalk, scenarioMarkup(view()));
  assert.ok(!/feturbulence/i.test(chalk));
  assert.ok(!chalk.includes('#fbf3e6'));
});
