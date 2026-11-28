import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import type { Pose } from '../../../src/domain/cast/PoseAndExpression.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { stageProject } from '../../doubles/stageProject.ts';

/**
 * The test rig with its hand low at the side, except that thinking brings it up to the chin (the head of the 100 × 100
 * test rig is about y 11..51).
 */
class ThinkingRigCatalog extends FakeRigCatalog {
  override hand(rigId: string, pose?: Pose): Point | undefined {
    if (super.hand(rigId) === undefined) return undefined;
    return pose === 'think' ? { x: 55, y: 45 } : { x: 80, y: 85 };
  }
}

const check = (project: Project, rigs = new FakeRigCatalog()) =>
  new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new FakeSceneLibrary() }).run(project);
const warnings = (project: Project, rigs = new FakeRigCatalog()) => check(project, rigs).warnings.map(({ line, message }) => `${line}: ${message}`);
const FIELD = { type: 'scenario', background: { vector: 'field' } } as const;

test('9:16: a kite in the sky under the big text and a ball by the caption are warnings, never errors (Review Focus 5)', () => {
  const scene: ScenarioScene = { ...FIELD, characters: [{ character: 'nina', position: 'center' }],
    highlight: { text: 'PIPAS NO CÉU' }, props: [{ prop: 'kite', id: 'k', position: 'sky-center' }, { prop: 'ball', position: { x: 0.5, y: 0.8 } }] };
  const project = stageProject([{ text: 'Olha as pipas subindo.', scene }], { aspect: '9:16' });
  const found = warnings(project);
  assert.ok(found.some((warning) => /^1: .* cobre o objeto k$/.test(warning)), found.join('\n'));
  assert.ok(found.some((warning) => /^1: legenda cobre o objeto ball$/.test(warning)), found.join('\n'));
  assert.deepEqual(check(project).errors, []);
});

test('a big front prop over a head warns; the same prop behind the characters does not', () => {
  const big = (layer: 'front' | 'behind'): ScenarioScene => ({ ...FIELD, characters: [{ character: 'nina', position: 'center' }], props: [{ prop: 'door', position: 'center', scale: 3, layer }] });
  assert.ok(warnings(stageProject([{ scene: big('front') }])).some((warning) => /objeto door cobre a cabeça de nina/.test(warning)));
  assert.ok(!warnings(stageProject([{ scene: big('behind') }])).some((warning) => /cobre a cabeça/.test(warning)));
});

test('a prop that leaves the frame at the top is a warning', () => {
  const scene: ScenarioScene = { ...FIELD, characters: [], props: [{ prop: 'door', position: { x: 0.5, y: 0.1 } }] };
  assert.ok(warnings(stageProject([{ scene }])).includes('1: objeto door sai do quadro'));
});

test('the sides of the frame are not judged: a prop half out at the left says nothing', () => {
  const scene: ScenarioScene = { ...FIELD, characters: [], props: [{ prop: 'door', position: { x: 0, y: 0.7 } }] };
  assert.ok(!warnings(stageProject([{ scene }])).some((warning) => /door/.test(warning)));
});

test('an animal over a head warns, and is named as an animal', () => {
  const scene: ScenarioScene = { ...FIELD, characters: [{ character: 'nina', position: 'center' }], extras: [{ animal: 'cat', id: 'mimi', position: 'center', scale: 3 }] };
  assert.ok(warnings(stageProject([{ scene }])).some((warning) => /^1: animal mimi cobre a cabeça de nina$/.test(warning)));
});

test('a line with stage changes is measured at its end, after its moves; a line without them is not measured again', () => {
  const scene: ScenarioScene = { ...FIELD, characters: [{ character: 'nina', position: 'left' }] };
  const found = warnings(stageProject([{ scene }, { props: [{ id: 'door', prop: 'door', position: 'center' }], moves: [{ who: 'door', path: 'points', points: [{ x: 0.5, y: 0.1 }] }] }, {}]));
  assert.deepEqual(found.filter((warning) => /door sai do quadro/.test(warning)), ['2: objeto door sai do quadro']);
});

test('a held prop is not judged over the heads at rest, but warns when the pose brings it over its holder’s face (think)', () => {
  const scene: ScenarioScene = { ...FIELD, characters: [{ character: 'nina', position: 'center' }], props: [{ prop: 'ball', position: 'right' }] };
  const resting = warnings(stageProject([{ scene, hold: { character: 'nina', prop: 'ball' } }]), new ThinkingRigCatalog());
  assert.ok(!resting.some((warning) => /cobre a cabeça/.test(warning)), resting.join('\n'));
  const thinking = warnings(stageProject([{ scene, hold: { character: 'nina', prop: 'ball' } }, { pose: 'think' }]), new ThinkingRigCatalog());
  assert.ok(thinking.includes('2: objeto ball cobre a cabeça de nina na pose "think": segure o objeto com outra pose'), thinking.join('\n'));
  // a pose that keeps the hand at the side says nothing
  const waving = warnings(stageProject([{ scene, hold: { character: 'nina', prop: 'ball' } }, { pose: 'wave' }]), new ThinkingRigCatalog());
  assert.ok(!waving.some((warning) => /cobre a cabeça/.test(warning)), waving.join('\n'));
  const listening = warnings(stageProject([{ scene, hold: { character: 'nina', prop: 'ball' } }, { speaker: 'pino', reaction: { pose: 'think' } }]), new ThinkingRigCatalog());
  assert.ok(listening.some((warning) => /^2: objeto ball cobre a cabeça de nina na pose "think"/.test(warning)), listening.join('\n'));
});

test('a hold given while the holder still thinks (a pose from an earlier line) warns on the hold', () => {
  const scene: ScenarioScene = { ...FIELD, characters: [{ character: 'nina', position: 'center' }], props: [{ prop: 'ball', position: 'right' }] };
  const found = warnings(stageProject([{ scene, pose: 'think' }, {}, { hold: { character: 'nina', prop: 'ball' } }]), new ThinkingRigCatalog());
  assert.ok(found.includes('3: objeto ball cobre a cabeça de nina na pose "think": segure o objeto com outra pose'), found.join('\n'));
});
