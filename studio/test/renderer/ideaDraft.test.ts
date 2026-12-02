import { test } from 'node:test';
import assert from 'node:assert/strict';
import { draftProblems, emptyDraft, ideaOf, toggled } from '../../src/renderer/idea/ideaDraft.ts';
import { patched, withSeries } from '../../src/renderer/idea/seriesDraft.ts';
import type { SeriesEntry } from '../../src/shared/series.ts';
import { IDLE, reduceGeneration } from '../../src/renderer/idea/generation.ts';

test('a new draft asks for the theme, the audience and the tone; the duration has the core limits', () => {
  const draft = emptyDraft('pt-BR');
  assert.deepEqual(draftProblems(draft), ['theme', 'audience', 'tone']);
  const filled = { ...draft, theme: 'Gatos', audience: 'jovens', tone: 'leve' };
  assert.deepEqual(draftProblems(filled), []);
  assert.deepEqual(draftProblems({ ...filled, targetSeconds: 5 }), ['targetSeconds']);
  assert.deepEqual(draftProblems({ ...filled, targetSeconds: 10_801 }), ['targetSeconds']);
  assert.deepEqual(draftProblems({ ...filled, format: 'lesson', cast: ['lia', 'teo', 'bia'] }), ['cast']);
});

test('the idea sent has trimmed texts and leaves the empty lists out', () => {
  const draft = { ...emptyDraft('en'), theme: '  Gatos ', audience: 'jovens', tone: 'leve' };
  assert.deepEqual(ideaOf(draft), { format: 'story', aspect: '9:16', targetSeconds: 60, theme: 'Gatos', audience: 'jovens', tone: 'leve', language: 'en', viewers: 'general' });
  assert.deepEqual(ideaOf({ ...draft, cast: ['bia'], scenes: ['street'] }).cast, ['bia']);
  assert.deepEqual(toggled(toggled(['bia'], 'caio'), 'bia'), ['caio']);
});

test('the generation goes estimate → confirm → running with progress; progress before the start is ignored', () => {
  const estimate = { provider: 'anthropic', model: 'm', firstCall: 0.1, maximum: 1, calls: 4, repairs: 3 };
  let state = reduceGeneration(IDLE, { type: 'estimate' });
  assert.equal(reduceGeneration(state, { type: 'start' }), state, 'no start without the confirmation');
  state = reduceGeneration(state, { type: 'estimated', estimate });
  assert.deepEqual(state, { status: 'confirm', estimate });
  assert.equal(reduceGeneration(state, { type: 'progress', progress: { call: 1, most: 4 } }), state);
  state = reduceGeneration(state, { type: 'start' });
  state = reduceGeneration(state, { type: 'progress', progress: { call: 2, most: 4 } });
  assert.deepEqual(state, { status: 'running', estimate, progress: { call: 2, most: 4 } });
  assert.deepEqual(reduceGeneration(state, { type: 'close' }), IDLE);
});

const FOFO: SeriesEntry = { id: 'fofo-e-a-turma', series: { version: 1, name: 'Fofo e a Turma', audience: 'kids', cast: ['narrator', 'bia', 'fofo'] } };
// The ready characters the wizard knows (a series may name characters that are not one: they are left out).
const KNOWN = ['bia', 'caio', 'narrator'];

test('a series fills who watches and the cast the person has not chosen; "no series" takes them back', () => {
  const draft = emptyDraft('pt-BR');
  const picked = withSeries(draft, FOFO, KNOWN);
  assert.deepEqual([picked.series, picked.viewers, picked.cast], ['fofo-e-a-turma', 'kids', ['narrator', 'bia']]);
  const none = withSeries(picked, undefined, KNOWN);
  assert.deepEqual([none.series, none.viewers, none.cast], [undefined, 'general', []]);
  const chosen = patched(patched(draft, { viewers: 'general' }), { cast: ['caio'] });
  const kept = withSeries(chosen, FOFO, KNOWN);
  assert.deepEqual([kept.series, kept.viewers, kept.cast], ['fofo-e-a-turma', 'general', ['caio']]);
  assert.deepEqual(withSeries(chosen, undefined, KNOWN).cast, ['caio'], 'what the person chose stays without the series too');
  const onlyName = withSeries(draft, { id: 'zeca', series: { version: 1, name: 'Zeca' } }, KNOWN);
  assert.deepEqual([onlyName.viewers, onlyName.cast], ['general', []]);
});

test('a story of a series is an episode in the mode chosen (the whole script first by default); a lesson or no series is not', () => {
  const filled = { ...emptyDraft('pt-BR'), theme: 'A pipa', audience: 'crianças', tone: 'leve' };
  assert.equal(filled.episodeMode, 'whole');
  const picked = withSeries(filled, FOFO, KNOWN);
  assert.deepEqual(ideaOf(picked), {
    format: 'story', aspect: '9:16', targetSeconds: 60, theme: 'A pipa', audience: 'crianças', tone: 'leve', language: 'pt-BR', viewers: 'kids',
    cast: ['narrator', 'bia'], series: 'fofo-e-a-turma', episode: { mode: 'whole' },
  });
  assert.deepEqual(ideaOf({ ...picked, episodeMode: 'following' }).episode, { mode: 'following' });
  const lesson = ideaOf({ ...picked, format: 'lesson' });
  assert.equal(lesson.series, 'fofo-e-a-turma');
  assert.equal('episode' in lesson, false);
  assert.deepEqual(Object.keys(ideaOf(filled)).filter((key) => ['series', 'episode', 'episodeMode', 'chosen'].includes(key)), []);
});
