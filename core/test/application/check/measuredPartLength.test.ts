import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckProject } from '../../../src/application/use-cases/CheckProject.ts';
import { voiceSecondsOf } from '../../../src/application/use-cases/episode/voiceSeconds.ts';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../../../src/domain/layout/defaultLayoutRegistry.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { InMemoryVoiceStore } from '../../doubles/InMemoryVoiceStore.ts';
import { stageProject } from '../../doubles/stageProject.ts';

const scene: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }] };
const LONG = Array.from({ length: 260 }, () => 'palavra').join(' ');
const project = stageProject([{ scene, text: LONG }, { text: 'Oi.' }], { episode: { version: 1, parts: [{ id: 'part-1', from: '1', to: '2', status: 'draft' }] } });
const deps = { layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs: new FakeRigCatalog(), library: new FakeSceneLibrary() };
const lengthWarnings = (measured?: (id: string) => number | undefined) =>
  new CheckProject({ ...deps, measured }).run(project).warnings.map(({ message }) => message).filter((message) => /divida-a/.test(message));

test('without voices a part is judged by its estimate', () => {
  assert.equal(lengthWarnings().length, 1);
  assert.match(lengthWarnings()[0]!, /^parte 1: ~\d+ s; o alvo/);
});

test('with every line voiced, the part is judged by the recorded durations', () => {
  assert.deepEqual(lengthWarnings((id) => ({ '1': 70, '2': 1 })[id]), []);
  assert.match(lengthWarnings((id) => ({ '1': 95, '2': 1 })[id])[0]!, /^parte 1: ~\d+ s medidos; o alvo de uma parte é de 60 a 90 s \(divida-a\)$/);
});

test('a line without a voice brings the part back to its estimate', () => {
  assert.equal(lengthWarnings((id) => ({ '1': 70 })[id as '1']).length, 1);
});

test('the recorded seconds of each line come from the voice store (none for a line without a voice)', async () => {
  const store = new InMemoryVoiceStore();
  store.records.set('1', { file: 'voice/1.wav', hash: 'h', durationSeconds: 3.5, envelope: [], visemes: '' });
  const seconds = await voiceSecondsOf(project, store);
  assert.deepEqual([seconds('1'), seconds('2')], [3.5, undefined]);
});
