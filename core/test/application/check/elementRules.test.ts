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

test('an unknown prop or animal names the close ids of the library', () => {
  const errors = errorsOf(stageProject([{ scene: FIELD({ props: [{ prop: 'bal', position: 'center' }], extras: [{ animal: 'kat', position: 'far-left' }] }) }]));
  assert.ok(errors.includes('1: objeto "bal" não existe na biblioteca (parecidos: ball)'), errors.join('\n'));
  assert.ok(errors.some((error) => /^1: animal "kat" não existe na biblioteca/.test(error)), errors.join('\n'));
});

test('a colour key or a motion the item does not have is an error listing what it has', () => {
  const errors = errorsOf(stageProject([{ scene: FIELD({ props: [{ prop: 'ball', position: 'center', colors: { body: '#ffffff' }, motion: 'spin' }] }) }]));
  assert.ok(errors.includes('1: cor "body" desconhecida no objeto "ball" (use main)'), errors.join('\n'));
  assert.ok(errors.includes('1: o objeto "ball" não tem o movimento "spin" (tem: nenhum)'), errors.join('\n'));
  const plain = errorsOf(stageProject([{ scene: FIELD({ props: [{ prop: 'door', position: 'center', colors: { leaf: '#ffffff' } }] }) }]));
  assert.ok(plain.includes('1: cor "leaf" desconhecida no objeto "door" (o objeto não tem cores)'), plain.join('\n'));
});

test('ids not on stage, duplicates and position names are errors on the line that uses them', () => {
  const errors = errorsOf(stageProject([
    { scene: FIELD({ props: [{ prop: 'ball', position: 'center' }] }), moves: [{ who: 'ball', path: 'exit-right' }] },
    { hold: { character: 'nina', prop: 'ball' } },
    { scene: FIELD({ props: [{ prop: 'kite', position: 'left' }, { prop: 'kite', position: 'right' }, { prop: 'ball', id: 'center', position: 'center' }] }) },
  ]));
  assert.ok(errors.includes('2: "ball" não está em cena nesta fala'), errors.join('\n'));
  assert.ok(errors.includes('3: id "kite" repetido em cena: dê um "id" diferente a cada um'), errors.join('\n'));
  assert.ok(errors.includes('3: "center" é nome de posição: use outro id'), errors.join('\n'));
});

test('a lesson scene clears the stage: a line after it cannot move what was there', () => {
  const errors = errorsOf(stageProject([{ scene: FIELD({ props: [{ prop: 'ball', position: 'center' }] }) }, { scene: { type: 'talk' } }, { scene: FIELD(), moves: [{ who: 'ball', path: 'fall' }] }]));
  assert.ok(errors.includes('3: "ball" não está em cena nesta fala'), errors.join('\n'));
});

test('an unknown animal with nothing close lists the animals, and changes and beats are checked too', () => {
  const errors = errorsOf(stageProject([
    { scene: FIELD({ props: [{ prop: 'ball', position: 'center' }] }), extras: [{ id: 'zebra', animal: 'zebra', position: 'far-left' }] },
    { text: 'E [agora] o gato.', beats: [{ extras: [{ id: 'gato', animal: 'cat', position: 'far-right', colors: { fur: '#000000' }, motion: 'swim' }] }] },
    { props: [{ id: 'ball', colors: { stripe: '#000000' } }] },
    { props: [{ id: 'pipa', prop: 'xyzw', position: 'center' }] },
  ]));
  assert.ok(errors.includes('1: animal "zebra" não existe na biblioteca (animais: cat)'), errors.join('\n'));
  assert.ok(errors.includes('2: cor "fur" desconhecida no animal "cat" (use coat)'), errors.join('\n'));
  assert.ok(errors.includes('2: o animal "cat" não tem o movimento "swim" (tem: idle, walk)'), errors.join('\n'));
  assert.ok(errors.includes('3: cor "stripe" desconhecida no objeto "ball" (use main)'), errors.join('\n'));
  assert.ok(errors.includes('4: objeto "xyzw" não existe na biblioteca (veja a lista em core/library/props)'), errors.join('\n'));
});
