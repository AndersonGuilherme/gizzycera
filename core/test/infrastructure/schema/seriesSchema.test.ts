import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seriesPathSchema, seriesSchema } from '../../../src/infrastructure/schema/seriesSchema.ts';

const gauge = (id: string, extra: object = {}) => ({ id, kind: 'meter', label: 'Vento', ...extra });
const base = { version: 1, name: 'Fofo e a Turma' };
const ok = (value: unknown) => seriesSchema.safeParse(value).success;

test('accepts the smallest series', () => assert.ok(ok(base)));
test('accepts a full series', () => {
  assert.ok(ok({
    ...base, audience: 'kids', pacing: 'lively', music: { track: 'x' }, cast: ['fofo'],
    look: { background: '#112233', accent: '#ffb703', text: '#ffffff', emblem: 'kite' },
    gauges: [gauge('vento', { max: 50 }), { id: 'dia', kind: 'day', label: 'Dia' }],
  }));
});
test('rejects four gauges', () => assert.ok(!ok({ ...base, gauges: ['a', 'b', 'c', 'd'].map((id) => gauge(id)) })));
test('rejects repeated gauge ids', () => assert.ok(!ok({ ...base, gauges: [gauge('vento'), gauge('vento')] })));
test('rejects max on a counter', () => assert.ok(!ok({ ...base, gauges: [gauge('c', { kind: 'counter', max: 5 })] })));
test('rejects an unknown key', () => assert.ok(!ok({ ...base, extra: 1 })));
test('rejects a long name, a bad id and a long label', () => {
  assert.ok(!ok({ ...base, name: 'x'.repeat(61) }));
  assert.ok(!ok({ ...base, gauges: [gauge('Vento')] }));
  assert.ok(!ok({ ...base, gauges: [gauge('v', { label: 'x'.repeat(25) })] }));
});

test('series paths', () => {
  for (const good of ['../series/fofo.json', 'series.json']) assert.ok(seriesPathSchema.safeParse(good).success, good);
  for (const bad of ['/tmp/s.json', '../../s.json', 'a/../../s.json', 'C:\\s.json', '../s.txt']) assert.ok(!seriesPathSchema.safeParse(bad).success, bad);
});

test('the look may ask for the crayon drawing (or the chalk one) and nothing else', () => {
  const look = { background: '#112233', accent: '#ffb703', text: '#ffffff' };
  assert.ok(ok({ ...base, look: { ...look, drawing: 'crayon' } }));
  assert.ok(ok({ ...base, look: { ...look, drawing: 'chalk' } }));
  assert.ok(!ok({ ...base, look: { ...look, drawing: 'pastel' } }));
});
