import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crowdBeatRule } from '../../../src/application/use-cases/check/crowdRules.ts';
import type { Scene } from '../../../src/domain/script/Scene.ts';
import { stageProject } from '../../doubles/stageProject.ts';

const FIELD: Scene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'center' }] };
const FESTIVAL: Scene = { ...FIELD, crowd: { preset: 'festival', mood: 'sad' } };
const TITLE: Scene = { type: 'title', overline: 'Parte 1', title: 'A festa' };
const SPAN = '[Atchim!] Que vento bom.';

test('a mood beat on a scene with a crowd, and a whole crowd anywhere in a scenario, are fine', () => {
  const project = stageProject([
    { scene: FESTIVAL, text: SPAN, beats: [{ crowd: { mood: 'cheering' } }] },
    { text: SPAN, beats: [{ crowd: { mood: 'calm' } }] },
    { scene: FIELD, text: SPAN, beats: [{ crowd: { preset: 'street' } }] },
    { text: SPAN, beats: [{ crowd: { mood: 'sad' } }] },
  ]);
  assert.deepEqual(crowdBeatRule(project), []);
});

test('a beat that sets the crowd on a scene that is not a scenario is warned: no crowd shows there', () => {
  const project = stageProject([{ scene: TITLE, text: SPAN, beats: [{ crowd: { preset: 'festival' } }] }]);
  assert.deepEqual(crowdBeatRule(project), [{ line: '1', message: 'um beat muda a multidão ("crowd"), mas a cena na tela não é um cenário: ela não aparece' }]);
});

test('a mood beat on a scenario without a crowd is warned: give the preset', () => {
  const project = stageProject([{ scene: FIELD, text: SPAN, beats: [{ crowd: { mood: 'cheering' } }] }]);
  assert.deepEqual(crowdBeatRule(project), [
    { line: '1', message: 'um beat muda a multidão ("crowd") sem "preset", mas a cena não tem multidão: dê o "preset" na cena ou no beat' },
  ]);
});

test('the scene a line inherits carries the crowd of the beats before it', () => {
  const project = stageProject([
    { scene: FIELD, text: SPAN, beats: [{ crowd: { preset: 'festival', mood: 'sad' } }] },
    { text: SPAN, beats: [{ crowd: { mood: 'cheering' } }] },
  ]);
  assert.deepEqual(crowdBeatRule(project), []);
});
