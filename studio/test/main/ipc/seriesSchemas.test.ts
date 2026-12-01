import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REQUEST_SCHEMAS } from '../../../src/main/ipc/schemas.ts';

const IDEA = { format: 'story', aspect: '9:16', targetSeconds: 30, theme: 'Gatos', audience: 'jovens', tone: 'leve', language: 'pt-BR' };
const SERIES = { version: 1, name: 'Fofo e a Turma' };
const ok = (name: keyof typeof REQUEST_SCHEMAS, payload: unknown) => REQUEST_SCHEMAS[name].safeParse(payload).success;

test('an idea may name a series by its id and ask for an episode; a path or another mode is refused', () => {
  assert.equal(ok('projects.create', { idea: { ...IDEA, series: 'fofo-e-a-turma', episode: { mode: 'whole' } } }), true);
  assert.equal(ok('script.generate', { idea: { ...IDEA, series: 'fofo-2', episode: { mode: 'following' } } }), true);
  assert.equal(ok('projects.create', { idea: { ...IDEA, series: '../fora' } }), false);
  assert.equal(ok('projects.create', { idea: { ...IDEA, series: 'a/b' } }), false);
  assert.equal(ok('projects.create', { idea: { ...IDEA, series: 'Fofo' } }), false);
  assert.equal(ok('projects.create', { idea: { ...IDEA, episode: { mode: 'parts' } } }), false);
  assert.equal(ok('projects.create', { idea: { ...IDEA, episode: { mode: 'whole', extra: 1 } } }), false);
});

test('the series channels: a list asks nothing; a save takes a series (core checks it) and maybe a plain id, never a path', () => {
  assert.equal(ok('series.list', {}), true);
  assert.equal(ok('series.list', { folder: '/x' }), false);
  assert.equal(ok('series.save', { series: SERIES }), true);
  assert.equal(ok('series.save', { id: 'fofo-e-a-turma', series: SERIES }), true);
  assert.equal(ok('series.save', { id: '../../etc/passwd', series: SERIES }), false);
  assert.equal(ok('series.save', { id: '..', series: SERIES }), false);
  assert.equal(ok('series.save', { id: 'fofo', series: undefined }), false);
  assert.equal(ok('series.save', { series: { ...SERIES, name: 'x'.repeat(30_000) } }), false);
  assert.equal(ok('series.save', { series: SERIES, extra: 1 }), false);
});
