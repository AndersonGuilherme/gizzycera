import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { Framing, type FramingData } from '../../../src/domain/camera/Framing.ts';
import { SceneCamera } from '../../../src/domain/scenario/SceneCamera.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import type { CastMember } from '../../../src/presentation/scenes/SceneRegistry.ts';
import type { ScenarioOnScreen } from '../../support/scenarioMarkup.tsx';

// Render guard for the shots: a scenario without shots draws exactly as it did before them. The whole scene's markup
// (background, camera planes, characters, overlays) at a few frames of a run with a zoom-in and a shake beat is compared
// with a committed baseline, made with the code from before the shots; run with UPDATE_BASELINE=1 only after a
// deliberate change.
const BASELINE = fileURLToPath(new URL('../../fixtures/render/calm-scenario.html', import.meta.url));
const FRAMES = [0, 40, 90];
const SHAKE_AT = 80;
const RUN_FRAMES = 120;

const SCENE: ScenarioScene = {
  type: 'scenario', background: { vector: 'field' }, camera: { type: 'zoom-in' },
  characters: [{ character: 'nina', position: 'left' }, { character: 'teo', position: 'right' }],
  hud: { fields: [{ label: 'pontos', value: '3' }] },
};
const CAST: readonly CastMember[] = [{ id: 'nina', rig: 'gizzy', parameters: { hair: 'ponytail' } }, { id: 'teo', rig: 'gizzy', parameters: {} }];

// The run in `frame`: the zoom-in from its start, the shake from the beat at SHAKE_AT (its clock restarts there).
function onScreen(frame: number): ScenarioOnScreen {
  const shaking = frame >= SHAKE_AT;
  const scene: ScenarioScene = shaking ? { ...SCENE, camera: { type: 'shake' } } : SCENE;
  const camera = shaking ? { frame: frame - SHAKE_AT, frames: RUN_FRAMES - SHAKE_AT } : { frame, frames: SHAKE_AT };
  return { scene, cast: CAST, aspect: '16:9', frame, camera };
}

/** The test's markup module, bundled from its JSX (node runs no .tsx) next to the packages it imports. */
async function markupModule(): Promise<typeof import('../../support/scenarioMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/scenario-markup/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/scenarioMarkup.tsx', import.meta.url));
  const out = `${folder}scenarioMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

// React's generated ids (`useId`) numbered in the order they first appear (they follow the tree's shape, not the drawing).
function steadyIds(markup: string): string {
  const seen = new Map<string, string>();
  return markup.replace(/-R[0-9a-z]+(?=[")])/g, (id) => {
    if (!seen.has(id)) seen.set(id, `-id${seen.size}`);
    return seen.get(id)!;
  });
}

test('a scenario without shots draws exactly as the committed baseline', async () => {
  const { scenarioMarkup } = await markupModule();
  const drawn = steadyIds(FRAMES.map((frame) => `<!-- frame ${frame} -->\n${scenarioMarkup(onScreen(frame))}`).join('\n'));
  if (process.env.UPDATE_BASELINE === '1') writeFileSync(BASELINE, `${drawn}\n`);
  assert.ok(drawn.includes('<svg'), 'the scene draws SVG');
  assert.ok(drawn.includes('transform:translate('), 'the camera moves the world');
  assert.equal(drawn, readFileSync(BASELINE, 'utf8').trimEnd(), 'the drawing without shots changed: compare with the baseline');
});

const SHOT: FramingData = { zoom: 2, x: 0.2, y: -0.1, rotation: 0 };
const transformOf = (framing: Framing) => `transform:${framing.cssTransform()}`;

test("in a shot, the world moves by the scene's camera move seen inside the shot", async () => {
  const { scenarioMarkup } = await markupModule();
  const drawn = scenarioMarkup({ ...onScreen(40), shot: SHOT });
  const move = SceneCamera.of(SCENE.camera, { spots: [], aspect: AspectRatio.of('16:9') }).framingAt({ frame: 40, frames: SHAKE_AT });
  assert.ok(drawn.includes(transformOf(move.inside(Framing.of(SHOT)))), 'the move nested in the shot');
  assert.ok(!drawn.includes(transformOf(move)), 'not the move alone');
});

test('a move aimed at a character is left out inside a shot that already frames someone', async () => {
  const { scenarioMarkup } = await markupModule();
  const aimed = { ...onScreen(40), scene: { ...SCENE, camera: { type: 'zoom-in', target: 'nina' } } } as const;
  assert.ok(scenarioMarkup({ ...aimed, shot: SHOT }).includes(transformOf(Framing.of(SHOT))), 'the shot alone');
  assert.equal(scenarioMarkup({ ...aimed, shot: Framing.neutral() }), scenarioMarkup(aimed), 'a wide shot keeps the aimed move');
});
