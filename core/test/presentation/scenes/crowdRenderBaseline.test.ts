import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import type { CrowdJson } from '../../../src/domain/crowd/CrowdPresets.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { ScenarioOnScreen } from '../../support/scenarioMarkup.tsx';

// Render guard for the period looks: a crowd without a `look` (or with `modern`) draws exactly as before them (the
// baseline was made with the code from before them); run with UPDATE_BASELINE=1 only after a deliberate change.
const BASELINE = fileURLToPath(new URL('../../fixtures/render/modern-crowds.html', import.meta.url));
const CROWDS: readonly CrowdJson[] = [{ preset: 'street' }, { preset: 'audience', mood: 'cheering' }, { preset: 'classroom', mood: 'sad' }];
const CROWD_LAYER = /<svg data-crowd=""[\s\S]*?<\/svg>/;

const view = (crowd: CrowdJson, aspect: string): ScenarioOnScreen => {
  const scene: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [], crowd };
  return { scene, cast: [], aspect, frame: 17, camera: { frame: 17, frames: 90 } };
};

async function markupModule(): Promise<typeof import('../../support/scenarioMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/crowd-baseline/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/scenarioMarkup.tsx', import.meta.url));
  const out = `${folder}scenarioMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

const layerOf = (markup: string): string => markup.match(CROWD_LAYER)?.[0] ?? '';

test('crowds without a look draw exactly as the committed baseline, and `modern` is the same as no look', async () => {
  const { scenarioMarkup } = await markupModule();
  const each = ['16:9', '9:16'].flatMap((aspect) => CROWDS.map((crowd) => ({ crowd, aspect })));
  const drawn = each.map(({ crowd, aspect }) => `<!-- ${crowd.preset} ${aspect} -->\n${layerOf(scenarioMarkup(view(crowd, aspect)))}`).join('\n');
  if (process.env.UPDATE_BASELINE === '1') writeFileSync(BASELINE, `${drawn}\n`);
  assert.equal(drawn, readFileSync(BASELINE, 'utf8').trimEnd(), 'a crowd without a look changed: compare with the baseline');
  const modern = { ...CROWDS[0]!, look: 'modern' } as CrowdJson;
  assert.equal(layerOf(scenarioMarkup(view(modern, '16:9'))), layerOf(scenarioMarkup(view(CROWDS[0]!, '16:9'))));
});
