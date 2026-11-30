import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import type { Pose } from '../../../src/domain/cast/PoseAndExpression.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import type { RigBody } from '../../../src/domain/character/BodyAnchors.ts';
import { SceneLibraryFromCatalog } from '../../../src/presentation/props/SceneLibraryFromCatalog.ts';
import { RigCatalogFromRegistry } from '../../../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../../src/presentation/rigs/rigRegistry.ts';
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
  assert.ok(warnings(stageProject([{ scene }])).includes('1: objeto door sai do quadro: mude a posição ou diminua a escala'));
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
  const found = warnings(stageProject([{ scene }, { props: [{ id: 'door', prop: 'door', position: 'center' }], moves: [{ who: 'door', path: 'points', points: [{ x: 0.5, y: 0.7 }, { x: 0.5, y: 0.1 }] }] }, {}]));
  assert.deepEqual(found.filter((warning) => /door sai do quadro/.test(warning)), ['2: objeto door sai do quadro: mude a posição ou diminua a escala']);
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

const HOLDING: ScenarioScene = { ...FIELD, characters: [{ character: 'nina', position: 'center' }], props: [{ prop: 'ball', position: 'right' }] };
const faceWarnings = (found: readonly string[]) => found.filter((warning) => /cobre a cabeça de nina/.test(warning));

test('poses reset on every line, as the renderer draws them: a think from an earlier line does not carry into a hold', () => {
  const found = warnings(stageProject([{ scene: HOLDING, pose: 'think' }, {}, { hold: { character: 'nina', prop: 'ball' } }]), new ThinkingRigCatalog());
  assert.deepEqual(faceWarnings(found), [], found.join('\n'));
});

test('a prop held through a think line warns on that line only', () => {
  const found = warnings(stageProject([{ scene: HOLDING, hold: { character: 'nina', prop: 'ball' } }, {}, { pose: 'think' }, {}]), new ThinkingRigCatalog());
  assert.deepEqual(faceWarnings(found), ['3: objeto ball cobre a cabeça de nina na pose "think": segure o objeto com outra pose']);
});

test('a held prop without a grip hangs by its ground point and is still judged', () => {
  const scene: ScenarioScene = { ...HOLDING, props: [{ prop: 'door', position: 'right', scale: 0.3 }] };
  const found = warnings(stageProject([{ scene, hold: { character: 'nina', prop: 'door' } }, { pose: 'think' }]), new ThinkingRigCatalog());
  assert.ok(found.includes('2: objeto door cobre a cabeça de nina na pose "think": segure o objeto com outra pose'), found.join('\n'));
});

test('a line is judged before the next stage change and before the run ends, even when its move runs on', () => {
  // the ball's long move would end after line 2 removes the door: line 1 is still judged with the door up there
  const scene: ScenarioScene = { ...FIELD, characters: [], props: [{ prop: 'door', position: { x: 0.5, y: 0.1 } }, { prop: 'ball', position: 'left' }] };
  const removed = warnings(stageProject([{ scene, moves: [{ who: 'ball', path: 'points', points: [{ x: 0.2, y: 0.7 }, { x: 0.6, y: 0.7 }], duration: 20 }] }, { props: [{ id: 'door', remove: true }] }]));
  assert.ok(removed.includes('1: objeto door sai do quadro: mude a posição ou diminua a escala'), removed.join('\n'));
  // a move cut by the end of the video is judged where the video leaves it: still at the top
  const cut = warnings(stageProject([{ scene: { ...FIELD, characters: [], props: [{ prop: 'door', position: { x: 0.5, y: 0.1 } }] }, moves: [{ who: 'door', path: 'points', points: [{ x: 0.5, y: 0.1 }, { x: 0.5, y: 0.9 }], duration: 30 }] }]));
  assert.ok(cut.includes('1: objeto door sai do quadro: mude a posição ou diminua a escala'), cut.join('\n'));
});

test('where an opening zoom ends, a prop pushed up into the big text warns; a zoom aimed at a character is not framed', () => {
  const scene: ScenarioScene = { ...FIELD, characters: [{ character: 'nina', position: 'right' }], highlight: { text: 'PIPAS' }, props: [{ prop: 'ball', position: { x: 0.3, y: 0.5 } }] };
  const covers = (found: readonly string[]) => found.filter((warning) => /cobre o objeto ball/.test(warning));
  assert.deepEqual(covers(warnings(stageProject([{ scene }]))), []);
  const zoomed = warnings(stageProject([{ scene: { ...scene, camera: { type: 'zoom-in', to: { zoom: 1.6, x: 0, y: 0 } } } }]));
  assert.deepEqual(covers(zoomed), ['1: destaque cobre o objeto ball']);
  const aimed = warnings(stageProject([{ scene: { ...scene, camera: { type: 'zoom-in', target: 'nina' } } }]));
  assert.deepEqual(covers(aimed), []);
});

/** The test rig with poses that move the hand: celebrate raises it above the head, explain holds it at the chest. */
class RaisingRigCatalog extends FakeRigCatalog {
  override hand(rigId: string, pose?: Pose): Point | undefined {
    if (super.hand(rigId) === undefined) return undefined;
    const hands: Partial<Record<Pose, Point>> = { celebrate: { x: 80, y: -60 }, explain: { x: 85, y: 40 } };
    return hands[pose ?? 'neutral'] ?? { x: 80, y: 85 };
  }
}

test('a held prop raised out of the top of the frame by a pose warns, even on a line that does not change the stage', () => {
  const scene: ScenarioScene = { ...FIELD, characters: [{ character: 'nina', position: 'center' }], props: [{ prop: 'umbrella', id: 'chuva', at: { of: 'nina' }, scale: 0.3 }] };
  const frameWarnings = (pose: Pose) =>
    warnings(stageProject([{ scene }, {}, { pose }]), new RaisingRigCatalog()).filter((warning) => /sai do quadro/.test(warning));
  // the whole drawing counts (the shaft and handle too), not only the canopy the face checks use
  assert.deepEqual(frameWarnings('celebrate'), ['3: objeto chuva sai do quadro na pose "celebrate" de nina: use outra pose ou diminua o objeto']);
  assert.deepEqual(frameWarnings('explain'), []);
});

test('a front prop over an animal extra’s head warns as it does for a person; behind it does not, and an animal never covers its own head', () => {
  const scene = (layer: 'front' | 'behind'): ScenarioScene => ({ ...FIELD, characters: [], extras: [{ animal: 'cat', id: 'mimi', position: 'center' }], props: [{ prop: 'door', position: 'center', scale: 3, layer }] });
  const front = warnings(stageProject([{ scene: scene('front') }]));
  assert.ok(front.includes('1: objeto door cobre a cabeça de mimi'), front.join('\n'));
  const behind = warnings(stageProject([{ scene: scene('behind') }]));
  assert.ok(!behind.some((warning) => /cobre a cabeça/.test(warning)), behind.join('\n'));
});

test('a front prop over a talking animal’s head (a cast member on an animal rig) warns', () => {
  const scene: ScenarioScene = { ...FIELD, characters: [{ character: 'miau', position: 'center' }], props: [{ prop: 'door', position: 'center', scale: 3, layer: 'front' }] };
  const found = warnings(stageProject([{ speaker: 'miau', scene }]));
  assert.ok(found.includes('1: objeto door cobre a cabeça de miau'), found.join('\n'));
});

test('one animal extra over another’s head warns', () => {
  const scene: ScenarioScene = { ...FIELD, characters: [], extras: [{ animal: 'cat', id: 'small', position: 'center' }, { animal: 'cat', id: 'big', position: 'center', scale: 3 }] };
  const found = warnings(stageProject([{ scene }]));
  assert.ok(found.includes('1: animal big cobre a cabeça de small'), found.join('\n'));
});

// A4: a held prop is drawn right after its holder, so it covers the heads drawn before the holder (farther back, or at the
// same depth earlier in the order), never the ones drawn after it; its holder's own face is `heldPropRule`'s to judge.
test('a held prop over another character’s head warns when that character is drawn before the holder', () => {
  const near: ScenarioScene = {
    ...FIELD, characters: [{ character: 'nina', position: { x: 0.44, y: 0.78 } }, { character: 'pino', position: { x: 0.56, y: 0.78 } }],
    props: [{ prop: 'ball', position: 'center', scale: 3 }],
  };
  const holding = (character: string, aspect: string) => warnings(stageProject([{ scene: near, hold: { character, prop: 'ball' } }], { aspect }));
  // 16:9: the same depth, drawn in the scene's order (nina, then pino)
  assert.ok(holding('pino', '16:9').includes('1: objeto ball cobre a cabeça de nina'), holding('pino', '16:9').join('\n'));
  assert.ok(!holding('nina', '16:9').some((warning) => /cabeça de pino/.test(warning)), holding('nina', '16:9').join('\n'));
  // 9:16: pino stands behind (higher on the frame), drawn first
  assert.ok(holding('nina', '9:16').includes('1: objeto ball cobre a cabeça de pino'), holding('nina', '9:16').join('\n'));
  assert.ok(!holding('pino', '9:16').some((warning) => /cabeça de nina$/.test(warning)), holding('pino', '9:16').join('\n'));
});

// Task 12 (T7 ruling): the prop a touch is made with may lie on the touched one's nose and mouth, never on its eyes.
const BEHIND = (target: string): ScenarioScene => ({
  ...FIELD, characters: [{ character: 'nina', position: 'left' }, { character: target, position: { x: 0.7, y: 0.7 } }], props: [{ prop: 'flower', id: 'flower', at: { of: 'nina' } }],
});
const coverChecked = (project: Project, rigs: FakeRigCatalog | RigCatalogFromRegistry) =>
  new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new SceneLibraryFromCatalog() }).run(project).warnings.map(({ line, message }) => `${line}: ${message}`);

test('a flower touching the nose of a character drawn behind its holder does not cover its head (the touch\'s own gesture)', () => {
  const cast = [{ id: 'nina', rig: 'gizzy' }, { id: 'fofo', rig: 'gizzy', parameters: { species: 'werewolf' } }];
  const project = stageProject([{ scene: BEHIND('fofo'), touch: { by: 'nina', target: 'fofo', kind: 'tickle', with: 'flower' } }, {}, {}], { cast });
  assert.ok(!coverChecked(project, new RigCatalogFromRegistry(rigRegistry)).some((warning) => /cobre a cabeça de fofo/.test(warning)));
});

/** The test rig with a face whose eyes reach down to its nose (y 15). */
class EyedRigCatalog extends FakeRigCatalog {
  override body(rigId: string): RigBody | undefined {
    const body = super.body(rigId);
    return rigId === 'test' && body ? { ...body, face: { x: 35, y: 8, width: 30, height: 25 } } : body;
  }
}

test('a touching flower over the eyes still covers the head', () => {
  const project = stageProject([{ scene: BEHIND('pino'), touch: { by: 'nina', target: 'pino', kind: 'tickle', with: 'flower' } }, {}, {}]);
  assert.ok(coverChecked(project, new EyedRigCatalog()).includes('1: objeto flower cobre a cabeça de pino'), coverChecked(project, new EyedRigCatalog()).join('\n'));
});
