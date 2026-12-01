import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { sceneSchema } from '../../../src/infrastructure/schema/sceneSchema.ts';
import type { ScenarioOnScreen } from '../../support/scenarioMarkup.tsx';

async function markupModule(): Promise<typeof import('../../support/scenarioMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/object-label-markup/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/scenarioMarkup.tsx', import.meta.url));
  const out = `${folder}scenarioMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

const SACK = { prop: 'seed-sack', position: { x: 0.7, y: 0.65 } } as const;
const scene = (prop: object, badge?: object): ScenarioScene => ({
  type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left', ...(badge ? { badge } : {}) }], props: [prop],
} as ScenarioScene);
const view = (shown: ScenarioScene): ScenarioOnScreen => ({ scene: shown, cast: [{ id: 'nina', rig: 'gizzy', parameters: {} }], aspect: '16:9', frame: 0, camera: { frame: 0, frames: 30 } });

test('a prop with a label draws its text on it; without one, no label is drawn', async () => {
  const { scenarioMarkup } = await markupModule();
  const labelled = scenarioMarkup(view(scene({ ...SACK, label: { text: '1260' } })));
  assert.ok(labelled.includes('data-part="object-label"'));
  assert.ok(labelled.includes('>1260</tspan>'));
  assert.equal(scenarioMarkup(view(scene(SACK))).includes('object-label'), false);
});

test('a character with a badge wears a card with its text on the chest; without one, none', async () => {
  const { scenarioMarkup } = await markupModule();
  const badged = scenarioMarkup(view(scene(SACK, { text: 'Ottavio · Comissão da Água' })));
  assert.ok(badged.includes('data-part="badge"'));
  assert.ok(badged.includes('Ottavio'));
  assert.equal(scenarioMarkup(view(scene(SACK))).includes('data-part="badge"'), false);
});

test('the scene schema takes a label on a prop and a badge on a character', () => {
  assert.equal(sceneSchema.safeParse(scene({ ...SACK, label: { text: '3', area: { x: 0.2, y: 0.1, width: 0.6, height: 0.3 } } }, { text: 'Helena' })).success, true);
  assert.equal(sceneSchema.safeParse(scene({ ...SACK, label: { text: '3', size: 2 } })).success, false);
});
