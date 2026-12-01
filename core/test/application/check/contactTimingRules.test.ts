import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RigCatalog } from '../../../src/application/ports/RigCatalog.ts';
import type { SceneLibrary } from '../../../src/application/ports/SceneLibrary.ts';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { plannedRun } from '../../../src/application/use-cases/check/checkAnchors.ts';
import { estimatedRuns } from '../../../src/application/use-cases/check/stageTracks.ts';
import { contactRunOf } from '../../../src/application/use-cases/check/contactScene.ts';
import { runWarnings } from '../../../src/application/use-cases/check/contactTimingRules.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { CharacterInScene, ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { SceneLibraryFromCatalog } from '../../../src/presentation/props/SceneLibraryFromCatalog.ts';
import { RigCatalogFromRegistry } from '../../../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../../src/presentation/rigs/rigRegistry.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { stageProject, type StageTestLine, type TestMember } from '../../doubles/stageProject.ts';

// Task 12: what the planned run shows of the contacts (reach, timing, faces, 9:16), as `check` errors and warnings.
type Facts = Readonly<{ rigs: RigCatalog; library: SceneLibrary }>;
const FAKE: Facts = { rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() };
const REAL: Facts = { rigs: new RigCatalogFromRegistry(rigRegistry), library: new SceneLibraryFromCatalog() };
const run = (project: Project, facts: Facts = FAKE) => new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, ...facts }).run(project);
const listed = (problems: readonly { line: string; message: string }[]) => problems.map(({ line, message }) => `${line}: ${message}`);
const has = (list: readonly string[], expected: string) => assert.ok(list.includes(expected), `missing «${expected}» in:\n${list.join('\n')}`);
const POSITIONS = ['left', 'right', 'center'] as const;
const sceneOf = (characters: readonly string[], extra: Partial<ScenarioScene> = {}): ScenarioScene => ({
  type: 'scenario', background: { vector: 'field' }, characters: characters.map((character, index): CharacterInScene => ({ character, position: POSITIONS[index]! })), ...extra,
});
const PAIR = sceneOf(['nina', 'pino']);
// Nina and Fofo on the real Gizzy rig (same size), Lia on the lia-style rig; Nina holds a flower when the scene gives her one.
const CAST: readonly TestMember[] = [
  { id: 'nina', rig: 'gizzy', parameters: { hair: 'ponytail' } }, { id: 'fofo', rig: 'gizzy', parameters: { species: 'werewolf' } }, { id: 'lia', rig: 'lia-style' },
];
const FLOWER = sceneOf(['nina', 'fofo'], { props: [{ prop: 'flower', id: 'flower', at: { of: 'nina' } }] });
const real = (lines: readonly StageTestLine[], aspect = '16:9') => run(stageProject(lines, { cast: CAST, aspect }), REAL);
const TICKLE = { by: 'nina', target: 'fofo', kind: 'tickle', with: 'flower' } as const;

test('a clean tickle with a flower (16:9) has no contact errors or warnings', () => {
  const { errors, warnings } = real([{ scene: FLOWER, touch: TICKLE }, {}, {}]);
  assert.deepEqual([...listed(errors), ...listed(warnings)], []);
});

test('lia tickling a same-size Gizzy with a flower touches by the tip: no reach warning (T7 ruling)', () => {
  const scene = sceneOf(['lia', 'fofo'], { props: [{ prop: 'flower', id: 'flower', at: { of: 'lia' } }] });
  const { errors, warnings } = real([{ scene, touch: { by: 'lia', target: 'fofo', kind: 'tickle', with: 'flower' } }, {}, {}]);
  assert.deepEqual([...listed(errors), ...listed(warnings)], []);
});

test('in 9:16 a touch declared on a later line than the scene\'s is an error: the pair is not side by side', () => {
  assert.deepEqual(listed(real([{ scene: FLOWER, touch: TICKLE }], '9:16').errors), []);
  has(listed(real([{ scene: FLOWER }, { touch: TICKLE }], '9:16').errors), '2: nina e fofo não estão lado a lado em 9:16: declare a interação na fala que abre a cena');
  has(listed(run(stageProject([{ scene: PAIR }, { highFive: { between: ['nina', 'pino'] } }], { aspect: '9:16' })).errors), '2: nina e pino não estão lado a lado em 9:16: declare a interação na fala que abre a cena');
});

test('in 9:16 a pair placed by a point below the ground stands over the caption (a warning)', () => {
  const scene: ScenarioScene = { ...PAIR, characters: [{ character: 'nina', position: { x: 0.3, y: 0.95 } }, { character: 'pino', position: 'right' }] };
  const { warnings } = run(stageProject([{ scene, highFive: { between: ['nina', 'pino'] } }], { aspect: '9:16' }));
  assert.ok(listed(warnings).some((warning) => warning.startsWith('1: nina fica abaixo do chão em 9:16: por cima da área da legenda')), listed(warnings).join('\n'));
});

test('an explicit anchor out of reach whatever the distance is an error naming the near shoulder', () => {
  const { errors } = run(stageProject([{ scene: PAIR, touch: { by: 'nina', target: 'pino', kind: 'pat', at: 'head-top' } }]));
  assert.ok(listed(errors).some((error) => /^1: nina não alcança "head-top" de pino: use "at": "shoulder-(left|right)" ou um alvo menor$/.test(error)), listed(errors).join('\n'));
});

test('a reach the stage clamps (lia on a same-size Gizzy flank, a walking hold) is a warning with the fix', () => {
  has(listed(real([{ scene: sceneOf(['lia', 'fofo']), touch: { by: 'lia', target: 'fofo', kind: 'tickle' } }]).warnings), '1: lia não alcança "belly" de fofo dali: use "with" (uma flor), outro "at" ou comece antes');
  const walking = real([{ scene: sceneOf(['nina', 'lia']), holdHands: { between: ['nina', 'lia'] }, moves: [{ who: 'nina', path: 'points', points: [{ x: 0.5, y: 0.76 }] }] }]);
  has(listed(walking.warnings), '1: nina e lia não alcançam as mãos andando: aproxime os dois antes de dar as mãos');
});

test('an empty-hand nose tickle between two same-size Gizzy characters warns for the face (W2)', () => {
  const { warnings } = real([{ scene: sceneOf(['nina', 'fofo']), touch: { by: 'nina', target: 'fofo', kind: 'tickle', at: 'nose' } }]);
  has(listed(warnings), '1: o toque/abraço cobre o rosto de fofo: use "with" (uma flor) ou afaste');
  assert.ok(!listed(warnings).some((warning) => /não alcança/.test(warning)), listed(warnings).join('\n'));
});

test('less than 0.8 s of touch left in the line is a warning, a contact with no room left too', () => {
  const late = { text: 'Olha só o que tem aqui no campo [hoje].', beats: [{ touch: { by: 'nina', target: 'pino', kind: 'touch' as const } }] };
  has(listed(run(stageProject([{ scene: PAIR }, late])).warnings), '2: sobra menos de 0.8 s de toque nesta fala: comece numa fala ou batida anterior');
  const { warnings } = run(stageProject([{ scene: PAIR, touch: { by: 'nina', target: 'pino', kind: 'touch' } }]));
  assert.ok(!listed(warnings).some((warning) => /sobra menos/.test(warning)), listed(warnings).join('\n'));
});

// Final review: a touch the next line repeats goes on (one window), so a short next line does not warn for it.
test('a touch going on over a short next line is not short: the hand stays on', () => {
  const touch = { by: 'nina', target: 'pino', kind: 'touch' } as const;
  has(listed(run(stageProject([{ scene: PAIR }, { text: 'Isso.', touch }])).warnings), '2: sobra menos de 0.8 s de toque nesta fala: comece numa fala ou batida anterior');
  const { warnings } = run(stageProject([{ scene: PAIR, touch }, { text: 'Isso.', touch }]));
  assert.ok(!listed(warnings).some((warning) => /sobra menos/.test(warning)), listed(warnings).join('\n'));
});

test('a hand already holding a prop cannot reach', () => {
  const scene = sceneOf(['nina', 'pino'], { props: [{ prop: 'ball', at: { of: 'nina' } }] });
  has(listed(run(stageProject([{ scene, touch: { by: 'nina', target: 'pino', kind: 'tickle' } }])).errors), '1: nina já está segurando "ball" com essa mão');
});

// Free hand: holding hands takes the hand on the partner's side, so the one prop a character holds goes to the other.
const KITES = sceneOf(['nina', 'fofo'], { props: [{ prop: 'kite', id: 'nina-kite', at: { of: 'nina' } }, { prop: 'kite', id: 'fofo-kite', at: { of: 'fofo' } }] });
const busy = (errors: readonly { line: string; message: string }[]) => listed(errors).filter((error) => /já está segurando/.test(error));

for (const aspect of ['16:9', '9:16']) {
  test(`holding hands while each holds a kite passes: the kite goes to the free hand (${aspect})`, () => {
    assert.deepEqual(busy(real([{ scene: KITES, holdHands: { between: ['nina', 'fofo'] } }, {}], aspect).errors), []);
    const walking = { moves: [{ who: 'nina', path: 'points' as const, points: [{ x: 0.6, y: 0.76 }] }] };
    assert.deepEqual(busy(real([{ scene: KITES, holdHands: { between: ['nina', 'fofo'] } }, walking, { release: ['nina', 'fofo'] as const }], aspect).errors), []);
  });
}

test('two held props and a hold of hands are still refused: the free hand takes only one', () => {
  const scene = sceneOf(['nina', 'pino'], { props: [{ prop: 'ball', at: { of: 'nina' } }, { prop: 'kite', at: { of: 'nina' } }] });
  const { errors } = run(stageProject([{ scene, holdHands: { between: ['nina', 'pino'] } }]));
  has(listed(errors), '1: nina já está segurando "ball" com essa mão');
  has(listed(errors), '1: nina já está segurando "kite" com essa mão');
});

test('a touch while hugging is an error', () => {
  const text = 'Olha [só] o que tem [aqui] no campo hoje.';
  const { errors } = real([{ scene: sceneOf(['nina', 'fofo']), text, beats: [{ hug: { between: ['nina', 'fofo'] } }, { touch: { by: 'nina', target: 'fofo', kind: 'pat' } }] }]);
  has(listed(errors), '1: nina já está abraçando');
});

test('a pose with the held arm is a warning: the arm keeps holding (the speaker\'s, a beat\'s, a listener\'s reaction)', () => {
  const scene = sceneOf(['lia', 'nina']);
  const held = { scene, holdHands: { between: ['lia', 'nina'] as const } };
  const message = '2: a pose "point" usa a mão dada: o braço continua segurando';
  has(listed(real([held, { speaker: 'nina', pose: 'point' }]).warnings), message);
  has(listed(real([held, { speaker: 'nina', text: 'Olha [só] o que tem aqui no campo hoje.', beats: [{ pose: 'point' }] }]).warnings), message);
  has(listed(real([held, { speaker: 'lia', reaction: { pose: 'point' } }]).warnings), message);
});

test('the held arm is judged on the actor\'s own rig: lia\'s think leaves her left hand hanging', () => {
  const scene = sceneOf(['lia', 'nina']);
  const held = { scene, holdHands: { between: ['lia', 'nina'] as const } };
  has(listed(real([held, { speaker: 'lia', pose: 'think' }]).warnings), '2: a pose "think" usa a mão dada: o braço continua segurando');
  // Walking away from Nina for the whole line, Lia holds with her left hand: her think does not move it.
  const away = { speaker: 'lia', pose: 'think' as const, moves: [{ who: 'lia', path: 'points' as const, points: [{ x: 0.1, y: 0.76 }], duration: 6 }] };
  const { warnings } = real([held, away]);
  assert.ok(!listed(warnings).some((warning) => /usa a mão dada/.test(warning)), listed(warnings).join('\n'));
});

test('a contact with fewer than 4 frames of the run left is dropped by the stage, and warned about', () => {
  const project = stageProject([{ scene: PAIR, touch: { by: 'nina', target: 'pino', kind: 'touch' } }]);
  const [estimated] = estimatedRuns(project);
  const late = contactRunOf(project, { ...estimated!, ends: [3] }, FAKE);
  assert.deepEqual(late.frames.contacts(), []);
  has(listed(runWarnings(late, FAKE)), '1: sobra menos de 0.8 s de toque nesta fala: comece numa fala ou batida anterior');
});

test('the approach walk is a move of the plan, so the speed check sees it', () => {
  const project = stageProject([{ scene: PAIR, touch: { by: 'nina', target: 'pino', kind: 'tickle' } }]);
  const [planned] = estimatedRuns(project);
  assert.ok(plannedRun(project, planned!, FAKE).moves().some(({ who }) => who === 'nina'));
  assert.ok(!listed(run(project).errors).some((error) => /pula de um quadro/.test(error)));
});

test('the HUD over the actor\'s head where its walk brings it for a touch is a warning (W2)', () => {
  const scene = sceneOf(['nina', 'pino'], { hud: { fields: [{ label: 'DIA', value: '1' }] } });
  const placed: ScenarioScene = { ...scene, characters: [{ character: 'nina', position: { x: 0.9, y: 0.6 } }, { character: 'pino', position: { x: 0.3, y: 0.6 } }] };
  has(listed(run(stageProject([{ scene: placed, touch: { by: 'nina', target: 'pino', kind: 'touch' } }])).warnings), '1: HUD (campos) cobre o toque/abraço de nina: afaste ou mude a posição');
});

test('a held prop that falls short says so without asking for a prop', () => {
  const scene: ScenarioScene = { ...PAIR, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: { x: 0.7, y: 0.7 } }], props: [{ prop: 'flower', id: 'flower', at: { of: 'nina' } }] };
  const facts: Facts = { rigs: FAKE.rigs, library: REAL.library };
  has(listed(run(stageProject([{ scene, touch: { by: 'nina', target: 'pino', kind: 'tickle', with: 'flower' } }]), facts).warnings), '1: nina não alcança "nose" de pino dali: use outro "at" ou comece antes');
});
