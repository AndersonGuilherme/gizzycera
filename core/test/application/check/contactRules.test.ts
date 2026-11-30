import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import type { BodyAnchor } from '../../../src/domain/character/BodyAnchors.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { stageProject, type TestMember } from '../../doubles/stageProject.ts';

// Task 12: the stage's state and references for touches and pair interactions, as `check` errors and warnings (pt-BR).
const check = (project: Project) => new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() }).run(project);
const listed = (problems: readonly { line: string; message: string }[]) => problems.map(({ line, message }) => `${line}: ${message}`);
const errorsOf = (project: Project) => listed(check(project).errors);
const warningsOf = (project: Project) => listed(check(project).warnings);
const sceneOf = (characters: readonly string[], extra: Partial<ScenarioScene> = {}): ScenarioScene => ({
  type: 'scenario', background: { vector: 'field' }, characters: characters.map((character, index) => ({ character, position: (['left', 'right', 'center'] as const)[index]! })), ...extra,
});
const PAIR = sceneOf(['nina', 'pino']);
// Three armed characters on the test rig, for chains and a hug with someone else.
const TRIO: readonly TestMember[] = [{ id: 'nina', rig: 'test' }, { id: 'pino', rig: 'test' }, { id: 'teo', rig: 'test' }];
const has = (list: readonly string[], expected: string) => assert.ok(list.includes(expected), `missing «${expected}» in:\n${list.join('\n')}`);

test('a mistyped character in a touch or a pair names the ones on stage that look like it', () => {
  has(errorsOf(stageProject([{ scene: PAIR, touch: { by: 'nina', target: 'pinno', kind: 'tickle' } }])), '1: "pinno" não está em cena nesta fala (talvez: pino)');
  has(errorsOf(stageProject([{ scene: PAIR, highFive: { between: ['ninna', 'pino'] } }])), '1: "ninna" não está em cena nesta fala (talvez: nina)');
});

test('an anchor the target does not have names the ones that look like it', () => {
  const scene = sceneOf(['nina'], { extras: [{ animal: 'cat', id: 'gato', position: 'right' }] });
  has(errorsOf(stageProject([{ scene, touch: { by: 'nina', target: 'gato', kind: 'touch', at: 'nosee' as BodyAnchor } }])), '1: "nosee" não está em cena nesta fala (talvez: nose)');
});

test('an armless actor cannot touch, and a pair needs arms on both', () => {
  const scene = sceneOf(['nina', 'miau', 'narrator']);
  has(errorsOf(stageProject([{ scene, touch: { by: 'miau', target: 'nina', kind: 'pat' } }])), '1: miau não tem braços para tocar');
  has(errorsOf(stageProject([{ scene, touch: { by: 'narrator', target: 'nina', kind: 'pat' } }])), '1: narrator não tem braços para tocar');
  has(errorsOf(stageProject([{ scene, highFive: { between: ['nina', 'miau'] } }])), '1: "highFive" precisa de braços nos dois: miau não tem');
  has(errorsOf(stageProject([{ scene, hug: { between: ['narrator', 'nina'] } }])), '1: "hug" precisa de braços nos dois: narrator não tem');
});

test('a touch with a prop the actor does not hold is an error', () => {
  const scene = sceneOf(['nina', 'pino'], { props: [{ prop: 'ball', position: 'center' }] });
  has(errorsOf(stageProject([{ scene, touch: { by: 'nina', target: 'pino', kind: 'tickle', with: 'ball' } }])), '1: "ball" não está na mão de nina');
});

test('nobody touches or pairs with itself', () => {
  has(errorsOf(stageProject([{ scene: PAIR, touch: { by: 'nina', target: 'nina', kind: 'poke' } }])), '1: o toque precisa de outro alvo: nina não pode tocar em si');
  has(errorsOf(stageProject([{ scene: PAIR, holdHands: { between: ['nina', 'nina'] } }])), '1: "holdHands" precisa de dois personagens diferentes: nina está duas vezes');
});

test('a character in a line\'s touch cannot also high-five, take hands or hug in it (the stage skips the pair)', () => {
  has(errorsOf(stageProject([{ scene: PAIR, touch: { by: 'nina', target: 'pino', kind: 'pat' }, highFive: { between: ['nina', 'pino'] } }])), '1: um personagem não pode tocar e bater a mão na mesma fala');
  has(errorsOf(stageProject([{ scene: PAIR, holdHands: { between: ['nina', 'pino'] }, hug: { between: ['pino', 'nina'] } }])), '1: um personagem não pode dar as mãos e abraçar na mesma fala');
});

test('hands are held in pairs: a chain keeps only the first bond', () => {
  const scene = sceneOf(['nina', 'pino', 'teo']);
  const errors = errorsOf(stageProject([{ scene, holdHands: { between: ['nina', 'pino'] } }, { holdHands: { between: ['pino', 'teo'] } }], { cast: TRIO }));
  has(errors, '2: pino já está de mãos dadas com nina: só a primeira mão dada vale (solte antes com "release")');
});

test('a held partner does not follow an arc, a fall, a bounce or a fly-across', () => {
  const errors = errorsOf(stageProject([{ scene: PAIR, holdHands: { between: ['nina', 'pino'] } }, { moves: [{ who: 'nina', path: 'arc', to: 'center' }] }]));
  has(errors, '2: nina está de mãos dadas com pino: "arc" não leva pino junto (use "points" ou solte as mãos antes)');
});

test('a held hand cannot hold, give or throw', () => {
  const scene = sceneOf(['nina', 'pino'], { props: [{ prop: 'ball', position: 'center' }] });
  const errors = errorsOf(stageProject([{ scene, holdHands: { between: ['nina', 'pino'] } }, { hold: { character: 'pino', prop: 'ball' } }]));
  has(errors, '2: pino está de mãos dadas com essa mão');
  const holding = sceneOf(['nina', 'pino', 'teo'], { props: [{ prop: 'ball', at: { of: 'teo' } }] });
  const gave = errorsOf(stageProject([{ scene: holding, holdHands: { between: ['nina', 'pino'] } }, { give: { from: 'teo', to: 'nina', prop: 'ball' } }], { cast: TRIO }));
  has(gave, '2: nina está de mãos dadas com essa mão');
  const thrown = errorsOf(stageProject([{ scene: holding, holdHands: { between: ['nina', 'teo'] } }, { throw: { character: 'teo', prop: 'ball', to: 'pino' } }], { cast: TRIO }));
  has(thrown, '2: teo está de mãos dadas com essa mão');
  const released = errorsOf(stageProject([{ scene, holdHands: { between: ['nina', 'pino'] } }, { release: ['nina', 'pino'] }, { hold: { character: 'pino', prop: 'ball' } }]));
  assert.ok(!released.some((error) => /mãos dadas/.test(error)), released.join('\n'));
});

test('a hug with someone else lets go of held hands (a warning)', () => {
  const scene = sceneOf(['nina', 'pino', 'teo']);
  has(warningsOf(stageProject([{ scene, holdHands: { between: ['nina', 'pino'] } }, { hug: { between: ['pino', 'teo'] } }], { cast: TRIO })), '2: o abraço solta as mãos de nina e pino');
});

test('an empty reaction is a warning', () => {
  has(warningsOf(stageProject([{ scene: PAIR, touch: { by: 'nina', target: 'pino', kind: 'tickle', reaction: {} } }])), '1: "reaction" vazio no toque de nina: diga "expression" ou "body", ou tire');
});

test('touches and pairs that are fine give no contact problem', () => {
  const { errors, warnings } = check(stageProject([
    { scene: PAIR, touch: { by: 'nina', target: 'pino', kind: 'tickle', reaction: { expression: 'happy' } } },
    { holdHands: { between: ['nina', 'pino'] } },
    { release: ['nina', 'pino'] },
    { highFive: { between: ['pino', 'nina'] } },
  ]));
  assert.deepEqual([...listed(errors), ...listed(warnings)], []);
});
