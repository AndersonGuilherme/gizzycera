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
const SCENE: ScenarioScene = {
  type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }],
  props: [{ prop: 'ball', at: { of: 'nina', anchor: 'hand' } }],
};
const ENTERS = { moves: [{ who: 'pino', path: 'enter-right' }] } as const;

// A1: a prop handed to (or held, thrown by) a character still off screen waiting for its entrance flies off the frame.
test('a character who receives, holds or throws a prop before walking in warns, on the line that does it', () => {
  const given = check(stageProject([{ scene: SCENE, give: { from: 'nina', to: 'pino', prop: 'ball' } }, ENTERS]));
  assert.match(messages(given.warnings), /"pino" recebe "ball" antes de entrar/);
  assert.equal(given.warnings.find(({ message }) => /antes de entrar/.test(message))?.line, '1');
  const thrown = check(stageProject([{ scene: SCENE, throw: { character: 'nina', prop: 'ball', to: 'pino' } }, ENTERS]));
  assert.match(messages(thrown.warnings), /"pino" recebe "ball" antes de entrar/);
  const pinoHolds: ScenarioScene = { ...SCENE, props: [{ prop: 'ball', position: 'center' }] };
  const held = check(stageProject([{ scene: pinoHolds, hold: { character: 'pino', prop: 'ball' } }, ENTERS]));
  assert.match(messages(held.warnings), /"pino" segura "ball" antes de entrar/);
  const pinoHas: ScenarioScene = { ...SCENE, props: [{ prop: 'ball', at: { of: 'pino', anchor: 'hand' } }] };
  const tossed = check(stageProject([{ scene: pinoHas, throw: { character: 'pino', prop: 'ball', to: 'nina' } }, ENTERS]));
  assert.match(messages(tossed.warnings), /"pino" joga "ball" antes de entrar/);
});

test('after the entrance, or for a character already on stage, nothing warns', () => {
  const after = check(stageProject([{ scene: SCENE }, ENTERS, { give: { from: 'nina', to: 'pino', prop: 'ball' } }]));
  assert.doesNotMatch(messages(after.warnings), /antes de entrar/);
  const present = check(stageProject([{ scene: SCENE, give: { from: 'nina', to: 'pino', prop: 'ball' } }]));
  assert.doesNotMatch(messages(present.warnings), /antes de entrar/);
});
