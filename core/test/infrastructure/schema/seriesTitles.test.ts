import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LOOK, Series } from '../../../src/domain/series/Series.ts';
import { withSeriesTitles } from '../../../src/infrastructure/schema/seriesTitles.ts';
import type { ScriptJson } from '../../../src/infrastructure/schema/scriptSchema.ts';

const line = (id: string, scene?: unknown) => ({ id, speaker: 'ana', chapter: 1, text: 'Oi.', ...(scene ? { scene } : {}) });
const script = (scene: unknown): ScriptJson => ({ chapters: ['A'], lines: [line('1', { type: 'talk' }), line('2', scene)] }) as unknown as ScriptJson;
const series = Series.of({ version: 1, name: 'Fofo e a Turma', look: { background: '#112233', accent: '#ffcc00', text: '#ffffff', emblem: 'kite' } });
const sceneOf = (json: ScriptJson) => (json.lines[1] as { scene: unknown }).scene;

test('with a series, the title scene gets its name and look', () => {
  const filled = withSeriesTitles(script({ type: 'series-title', question: 'E agora?' }), series, 'Projeto');
  assert.deepEqual(sceneOf(filled), { type: 'series-title', question: 'E agora?', name: 'Fofo e a Turma', look: series.look() });
});

test('without a series, the name is the project title and the look the default', () => {
  const filled = withSeriesTitles(script({ type: 'series-title', question: 'E agora?' }), undefined, 'Projeto');
  assert.deepEqual(sceneOf(filled), { type: 'series-title', question: 'E agora?', name: 'Projeto', look: DEFAULT_LOOK });
});

test('a declared name and look stay', () => {
  const own = { type: 'series-title', question: 'E agora?', name: 'Meu nome', look: DEFAULT_LOOK };
  assert.deepEqual(sceneOf(withSeriesTitles(script(own), series, 'Projeto')), own);
});

test('other scenes are untouched and the same object comes back when nothing changed', () => {
  const plain = script({ type: 'talk' });
  assert.equal(withSeriesTitles(plain, series, 'Projeto'), plain);
  const done = script({ type: 'series-title', question: 'E?', name: 'N', look: DEFAULT_LOOK });
  assert.equal(withSeriesTitles(done, series, 'Projeto'), done);
});
