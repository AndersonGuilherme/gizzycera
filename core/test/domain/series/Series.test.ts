import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LOOK, Series } from '../../../src/domain/series/Series.ts';
import { seriesDefaults } from '../../../src/domain/series/seriesDefaults.ts';
import type { ProjectProfile } from '../../../src/domain/project/ProjectProfile.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const profile: ProjectProfile = {
  title: 'T', format: 'story', language: Language.of('pt-BR'), aspect: AspectRatio.of('9:16'), voice: { provider: 'qwen' },
};
const series = Series.of({ version: 1, name: 'Fofo e a Turma', audience: 'kids', pacing: 'lively', music: { track: 'hopping-chick' } });

test('the series fills the audience, pacing and music a profile lacks', () => {
  const filled = seriesDefaults(profile, series);
  assert.equal(filled.audience, 'kids');
  assert.equal(filled.pacing, 'lively');
  assert.deepEqual(filled.music, { track: 'hopping-chick' });
});

test('the project own audience wins and the rest is filled', () => {
  const filled = seriesDefaults({ ...profile, audience: 'general' }, series);
  assert.equal(filled.audience, 'general');
  assert.equal(filled.pacing, 'lively');
  assert.deepEqual(filled.music, { track: 'hopping-chick' });
});

test('without a series the same profile comes back', () => {
  assert.equal(seriesDefaults(profile, undefined), profile);
});

test('a music of false in the project stays false', () => {
  assert.equal(seriesDefaults({ ...profile, music: false }, series).music, false);
});

test('the look merges over the default', () => {
  assert.deepEqual(series.look(), DEFAULT_LOOK);
  const own = Series.of({ version: 1, name: 'X', look: { background: '#000000', accent: '#111111', text: '#222222' } });
  assert.deepEqual(own.look(), { background: '#000000', accent: '#111111', text: '#222222', emblem: 'star' });
});

test('gauges are found by id and a meter defaults its max to 100', () => {
  const s = Series.of({ version: 1, name: 'X', cast: ['fofo'], gauges: [{ id: 'vento', kind: 'meter', label: 'Vento' }, { id: 'dia', kind: 'day', label: 'Dia' }] });
  assert.equal(s.gauge('vento')?.max, 100);
  assert.equal(s.gauge('dia')?.max, undefined);
  assert.equal(s.gauge('nada'), undefined);
  assert.deepEqual(s.defaultCast(), ['fofo']);
  assert.equal(series.gauges().length, 0);
});

test('a series draws in chalk unless its look asks for crayon, and the chalk look gains no key', () => {
  const look = { background: '#112233', accent: '#ffb703', text: '#ffffff' };
  assert.equal(series.drawing(), 'chalk');
  assert.deepEqual(series.look(), DEFAULT_LOOK);
  assert.equal(Series.of({ version: 1, name: 'G', look: { ...look, drawing: 'crayon' } }).drawing(), 'crayon');
  assert.equal(Series.of({ version: 1, name: 'G', look: { ...look, drawing: 'chalk' } }).drawing(), 'chalk');
});
