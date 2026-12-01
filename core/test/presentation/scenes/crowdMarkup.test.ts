import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { crowdLayout } from '../../../src/domain/crowd/CrowdLayout.ts';
import { scenarioBoxes } from '../../../src/domain/layout/scenarioLayout.ts';
import { BackdropLayout } from '../../../src/domain/scenario/BackdropLayout.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import type { CastMember } from '../../../src/presentation/scenes/SceneRegistry.ts';
import type { ScenarioOnScreen } from '../../support/scenarioMarkup.tsx';

const CAST: readonly CastMember[] = ['nina', 'fofo', 'pino'].map((id) => ({ id, rig: 'gizzy', parameters: {} }));
const FESTIVAL: ScenarioScene = {
  type: 'scenario', background: { vector: 'field' },
  characters: [{ character: 'nina', position: 'left' }, { character: 'fofo', position: 'center' }, { character: 'pino', position: 'right' }],
  hud: { fields: [{ label: 'VENTO', value: '0' }] },
};
const CROWDED: ScenarioScene = { ...FESTIVAL, crowd: { preset: 'festival', density: 1, mood: 'sad' } };
const view = (scene: ScenarioScene, aspect = '16:9'): ScenarioOnScreen => ({ scene, cast: CAST, aspect, frame: 12, camera: { frame: 12, frames: 90 } });

async function markupModule(): Promise<typeof import('../../support/scenarioMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/crowd-markup/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/scenarioMarkup.tsx', import.meta.url));
  const out = `${folder}scenarioMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

const CROWD_LAYER = /<svg data-crowd=""[\s\S]*?<\/svg>/;
const figuresIn = (markup: string) => markup.match(/data-crowd-figure=""/g)?.length ?? 0;
// The gizzy rig's own SVG (its view box): where the cast is drawn.
const FIRST_RIG = 'viewBox="-60 -30 520 630"';

test('a crowd scene draws its figures (as many as the layout keeps clear of the HUD); a scene without one draws none', async () => {
  const { scenarioMarkup } = await markupModule();
  for (const aspect of [AspectRatio.HORIZONTAL, AspectRatio.VERTICAL]) {
    const scene = aspect.vertical() ? { ...CROWDED, characters: CROWDED.characters.slice(0, 2) } : CROWDED;
    const keepClear = scenarioBoxes(scene, aspect).rectangles();
    const expected = crowdLayout(scene.crowd!, { backdrop: BackdropLayout.for(aspect), aspect, keepClear }).length;
    assert.ok(expected > 0);
    assert.equal(figuresIn(scenarioMarkup(view(scene, aspect.text()))), expected, aspect.text());
  }
  assert.equal(scenarioMarkup(view(FESTIVAL)).includes('data-crowd'), false);
});

test('the crowd is drawn behind the cast, and adding it changes nothing else in the scene', async () => {
  const { scenarioMarkup } = await markupModule();
  const crowded = scenarioMarkup(view(CROWDED));
  const layer = crowded.match(CROWD_LAYER)?.[0] ?? '';
  assert.ok(layer.length > 0);
  assert.ok(crowded.indexOf(layer) < crowded.indexOf(FIRST_RIG), 'before the first cast member');
  assert.equal(crowded.replace(layer, ''), scenarioMarkup(view(FESTIVAL)));
});

test('a crowd without a preset (a mood beat on a scene with no crowd) draws nobody and breaks nothing', async () => {
  const { scenarioMarkup } = await markupModule();
  const orphan = { ...FESTIVAL, crowd: { mood: 'sad' } } as unknown as ScenarioScene;
  assert.equal(scenarioMarkup(view(orphan)), scenarioMarkup(view(FESTIVAL)));
});
