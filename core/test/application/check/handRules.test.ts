import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import type { Project } from '../../../src/domain/project/Project.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { stageProject } from '../../doubles/stageProject.ts';

const library = new FakeSceneLibrary(); const rigs = new FakeRigCatalog();
const FIELD = (extra: Partial<ScenarioScene> = {}): ScenarioScene => ({ type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'miau', position: 'right' }], ...extra });
const errorsOf = (project: Project) => new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library }).run(project).errors.map(({ line, message }) => `${line}: ${message}`);

test('holding needs hands and a prop with a grip', () => {
  const errors = errorsOf(stageProject([{ scene: FIELD({ props: [{ prop: 'ball', position: 'center' }, { prop: 'door', position: 'far-left' }] }), beats: [], hold: { character: 'miau', prop: 'ball' } }, { hold: { character: 'nina', prop: 'door' } }]));
  assert.ok(errors.includes('1: miau não tem mãos para segurar "ball"'), errors.join('\n'));
  assert.ok(errors.includes('2: o objeto "door" não pode ser segurado (não tem ponto de pegar)'), errors.join('\n'));
});

test('a valid stage has no element errors', () => {
  const scene: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }], props: [{ prop: 'kite', at: { of: 'nina' }, motion: 'flutter' }] };
  assert.deepEqual(errorsOf(stageProject([{ scene }, { give: { from: 'nina', to: 'pino', prop: 'kite' } }])), []);
});

test('giving, throwing to someone and a prop at a character all need hands on both ends', () => {
  const errors = errorsOf(stageProject([
    { scene: FIELD({ characters: [{ character: 'nina', position: 'left' }, { character: 'miau', position: 'right' }, { character: 'narrator', position: 'center' }], props: [{ prop: 'ball', position: 'center' }, { prop: 'kite', at: { of: 'miau' } }] }) },
    { give: { from: 'nina', to: 'miau', prop: 'ball' } },
    { throw: { character: 'nina', prop: 'ball', to: 'narrator' } },
    { props: [{ id: 'door', prop: 'door', at: { of: 'nina' } }] },
  ]));
  assert.ok(errors.includes('1: miau não tem mãos para segurar "kite"'), errors.join('\n'));
  assert.ok(errors.includes('2: miau não tem mãos para segurar "ball"'), errors.join('\n'));
  assert.ok(errors.includes('3: narrator não tem mãos para segurar "ball"'), errors.join('\n'));
  assert.ok(errors.includes('4: o objeto "door" não pode ser segurado (não tem ponto de pegar)'), errors.join('\n'));
  assert.ok(!errors.some((error) => /^2: nina /.test(error)), errors.join('\n'));
});
