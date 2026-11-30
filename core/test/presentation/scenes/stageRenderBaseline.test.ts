import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import type { StageRun } from '../../support/stageMarkup.tsx';

// Final review (render guard): a scene without contacts draws exactly as it did before them. The world's markup (every
// character's and prop's SVG) at a few frames of a contact-free run is compared with a committed baseline, made with the
// code from before the character interactions (297d725); run with UPDATE_BASELINE=1 only after a deliberate change.
const BASELINE = fileURLToPath(new URL('../../fixtures/render/contact-free-stage.html', import.meta.url));
const FRAMES = [0, 45];

const RUN: StageRun = {
  aspect: '16:9',
  scene: {
    type: 'scenario', background: { vector: 'field' },
    characters: [{ character: 'nina', position: 'left' }, { character: 'teo', position: 'center' }, { character: 'lia', position: 'right' }],
    props: [{ prop: 'flower', id: 'flower', at: { of: 'nina' } }, { prop: 'ball', id: 'ball', position: { x: 0.62, y: 0.8 } }],
  },
  cast: [
    { id: 'nina', rig: 'gizzy', parameters: { hair: 'ponytail' } }, { id: 'teo', rig: 'gizzy', parameters: { species: 'werewolf' } }, { id: 'lia', rig: 'lia-style', parameters: {} },
  ],
  events: [
    { frame: 10, changes: { moves: [{ who: 'teo', path: 'points', points: [{ x: 0.5, y: 0.76 }, { x: 0.56, y: 0.76 }] }] } },
    { frame: 40, changes: { point: { character: 'lia', at: 'ball' } } },
  ],
  poses: [{ frame: 0, character: 'nina', pose: 'wave' }, { frame: 30, character: 'teo', pose: 'explain' }, { frame: 0, character: 'lia', pose: 'think' }],
};

/** The test's markup module, bundled from its JSX (node runs no .tsx) next to the packages it imports. */
async function markupModule(): Promise<typeof import('../../support/stageMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/stage-markup/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/stageMarkup.tsx', import.meta.url));
  const out = `${folder}stageMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

/**
 * The markup with React's generated ids (`useId`: clip paths, masks) numbered in the order they first appear: they follow
 * the component tree's shape, not what is drawn.
 */
function steadyIds(markup: string): string {
  const seen = new Map<string, string>();
  return markup.replace(/-R[0-9a-z]+(?=[")])/g, (id) => {
    if (!seen.has(id)) seen.set(id, `-id${seen.size}`);
    return seen.get(id)!;
  });
}

test('a contact-free scene draws its world exactly as the committed baseline', async () => {
  const { stageMarkup } = await markupModule();
  const drawn = steadyIds(FRAMES.map((frame) => `<!-- frame ${frame} -->\n${stageMarkup(RUN, frame)}`).join('\n'));
  if (process.env.UPDATE_BASELINE === '1') writeFileSync(BASELINE, `${drawn}\n`);
  assert.ok(drawn.includes('<svg'), 'the world draws SVG');
  assert.equal(drawn, readFileSync(BASELINE, 'utf8').trimEnd(), 'the contact-free drawing changed: compare with the baseline');
});
