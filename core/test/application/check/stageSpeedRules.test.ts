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

const check = (project: Project) => new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() }).run(project);
const messages = (problems: readonly { message: string }[]) => problems.map(({ message }) => message).join('\n');
const SCENE: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }], props: [{ prop: 'ball', position: 'center' }] };

// A5: §7 per frame. Whatever plans a step, nothing drawn jumps faster than the cap of the move drawing it.
test('an element that jumps between two frames is an error on the line where it jumps', () => {
  const { errors } = check(stageProject([
    { scene: SCENE, moves: [{ who: 'ball', path: 'points', points: [{ x: 0.5, y: 0.76 }, { x: 0.6, y: 0.76 }] }] },
    { moves: [{ who: 'ball', path: 'enter-left' }] },
  ]));
  const jump = errors.find(({ message }) => /"ball" pula de um quadro para o outro/.test(message));
  assert.ok(jump, messages(errors));
  assert.equal(jump.line, '2');
  assert.match(jump.message, /mais rápido que o limite seguro \(até 0\.6 da largura do quadro por segundo\)/);
});

test('moves, walks, hand-offs and entrances that are first moves never jump', () => {
  const scene: ScenarioScene = { ...SCENE, characters: [...SCENE.characters, { character: 'pino', position: 'right' }] };
  const { errors } = check(stageProject([
    { scene, moves: [{ who: 'pino', path: 'enter-right' }] },
    { hold: { character: 'nina', prop: 'ball' }, moves: [{ who: 'nina', path: 'points', points: [{ x: 0.3, y: 0.76 }] }] },
    { give: { from: 'nina', to: 'pino', prop: 'ball' } },
    { moves: [{ who: 'nina', path: 'exit-left' }] },
  ]));
  assert.doesNotMatch(messages(errors), /pula de um quadro/);
});
