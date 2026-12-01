import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { POSES } from '../../../src/domain/cast/PoseAndExpression.ts';
import { turned } from '../../../src/domain/character/BodyAnchors.ts';
import { CharacterState } from '../../../src/domain/character/CharacterState.ts';
import { gizzyDefinition } from '../../../src/presentation/rigs/gizzy/parameters.ts';
import { FEET } from '../../../src/presentation/rigs/gizzy/measures.ts';

const ELDER = { elder: true } as const;
const PIVOT = { x: 200, y: FEET.y };
const still = CharacterState.of({ pose: 'neutral', expression: 'neutral', look: 'camera', speaking: false, viseme: 'X', opening: 0, blink: 0, body: { y: 0, rotation: 0, scale: 1 } });

/** The markup module, bundled from its JSX (node runs no .tsx) next to the packages it imports. */
async function markupModule(): Promise<typeof import('../../support/gizzyMarkup.tsx')> {
  const folder = fileURLToPath(new URL('../../../node_modules/.cache/gizzy-markup/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const entry = fileURLToPath(new URL('../../support/gizzyMarkup.tsx', import.meta.url));
  const out = `${folder}gizzyMarkup.mjs`;
  await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', logLevel: 'error' });
  return import(`${pathToFileURL(out).href}?${Date.now()}`);
}

test('the gizzy rig has an elder posture, off by default', () => {
  assert.deepEqual(gizzyDefinition.parameters.elder, { type: 'boolean', defaultValue: false });
});

test('elder false draws byte for byte what a character without it draws, in every pose', async () => {
  const { gizzyMarkup } = await markupModule();
  for (const pose of POSES) assert.equal(gizzyMarkup({ elder: false, hair: 'bun' }, pose), gizzyMarkup({ hair: 'bun' }, pose), pose);
  assert.notEqual(gizzyMarkup(ELDER), gizzyMarkup({}), 'an elder is drawn differently');
});

test('an elder leans forward a little (at most 4°) around the feet, and the body motion says so', () => {
  const lean = gizzyDefinition.bodyMotion!(still, ELDER).lean;
  assert.ok(lean > 0 && lean <= 4, `lean ${lean}`);
  assert.equal(gizzyDefinition.bodyMotion!(still, {}).lean, 0);
  assert.deepEqual(gizzyDefinition.bodyMotion!(still, ELDER).pivot, PIVOT);
});

test('an elder\'s anchors are the same body turned by the lean: the hands move by the lean and nothing else', () => {
  const lean = gizzyDefinition.bodyMotion!(still, ELDER).lean;
  const [upright, elder] = [gizzyDefinition.bodyFor!({}), gizzyDefinition.bodyFor!(ELDER)];
  const anchors = POSES.flatMap((pose) => Object.entries(upright.anchors(pose)).map(([anchor, point]) => ({ pose, anchor, point: point! })));
  for (const { pose, anchor, point } of anchors) {
    const [expected, drawn] = [turned(point, PIVOT, lean), elder.anchors(pose)[anchor as keyof ReturnType<typeof elder.anchors>]!];
    assert.ok(Math.hypot(drawn.x - expected.x, drawn.y - expected.y) < 1e-9, `${pose} ${anchor}`);
  }
  assert.ok(anchors.length > 100, 'every anchor of every pose');
  assert.deepEqual(gizzyDefinition.bodyFor!({ elder: false }), upright, 'elder false: the same body');
});

test('an elder\'s head boxes and face move forward with the lean, so the face rules see the head where it is drawn', () => {
  const [upright, elder] = [gizzyDefinition.bodyFor!({}), gizzyDefinition.bodyFor!(ELDER)];
  for (const box of ['headBox', 'fullHeadBox', 'face'] as const) {
    const shift = elder[box]!.x - upright[box]!.x;
    assert.ok(shift > 10 && shift < 40, `${box} moved ${shift.toFixed(1)}`);
    assert.equal(elder[box]!.width, upright[box]!.width);
  }
  const [before, after] = [gizzyDefinition.stanceFor!({}).head!, gizzyDefinition.stanceFor!(ELDER).head!];
  assert.ok(after.x - before.x > 10, 'the stance head too');
});
