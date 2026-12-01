import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REQUEST_SCHEMAS } from '../../../src/main/ipc/schemas.ts';
import { REVISION_REQUEST } from '../../../src/main/ipc/scriptSchemas.ts';

const IDEA = { format: 'story', aspect: '9:16', targetSeconds: 30, theme: 'Gatos', audience: 'jovens', tone: 'leve', language: 'pt-BR' };
const ok = (name: keyof typeof REQUEST_SCHEMAS, payload: unknown) => REQUEST_SCHEMAS[name].safeParse(payload).success;

test('an idea within core limits passes; outside them, or with a path as a preset, it is refused', () => {
  assert.equal(ok('projects.create', { idea: IDEA }), true);
  assert.equal(ok('script.generate', { idea: { ...IDEA, cast: ['bia'], scenes: ['castle-rain'] } }), true);
  assert.equal(ok('script.generate', { idea: { ...IDEA, targetSeconds: 5 } }), false);
  assert.equal(ok('script.generate', { idea: { ...IDEA, targetSeconds: 30.5 } }), false);
  assert.equal(ok('script.estimate', { idea: { ...IDEA, theme: '   ' } }), false);
  assert.equal(ok('script.estimate', { idea: { ...IDEA, format: 'podcast' } }), false);
  assert.equal(ok('projects.create', { idea: { ...IDEA, cast: ['../../etc'] } }), false);
  assert.equal(ok('projects.create', { idea: { ...IDEA, extra: 1 } }), false);
  assert.equal(ok('projects.create', { idea: { ...IDEA, viewers: 'kids' } }), true);
  assert.equal(ok('projects.create', { idea: { ...IDEA, viewers: 'teens' } }), false);
});

test('a script in the middle of an edit can be saved; anything that is not a script cannot', () => {
  assert.equal(ok('script.save', { folder: '/p', script: { chapters: [''], lines: [{ id: '', text: 3 }] } }), true);
  assert.equal(ok('script.save', { folder: '/p', script: { chapters: [], lines: ['texto'] } }), false);
  assert.equal(ok('script.save', { folder: '/p', script: { lines: [] } }), false);
  assert.equal(ok('script.checkScene', { scene: { type: 'talk' } }), true);
  assert.equal(ok('projects.trash', { folder: '' }), false);
});

test('a revision within core limits passes; an unknown kind, a count out of range, a long request or an extra field is refused', () => {
  const script = { chapters: ['A'], lines: [{ id: '01', chapter: 1, speaker: 'bia', text: 'Oi.' }] };
  const valid = (revision: unknown) => REVISION_REQUEST.safeParse({ folder: '/p', script, revision }).success;
  assert.equal(valid({ kind: 'continue', count: 20, instruction: 'x'.repeat(600) }), true);
  assert.equal(valid({ kind: 'stage', lineIds: ['01'] }), true);
  assert.equal(valid({ kind: 'whole' }), true);
  assert.equal(valid({ kind: 'translate' }), false);
  assert.equal(valid({ kind: 'continue', count: 21 }), false);
  assert.equal(valid({ kind: 'continue', count: 1.5 }), false);
  assert.equal(valid({ kind: 'rewrite', lineIds: Array.from({ length: 41 }, (_value, index) => String(index)) }), false);
  assert.equal(valid({ kind: 'whole', instruction: 'x'.repeat(601) }), false);
  assert.equal(valid({ kind: 'whole', model: 'other' }), false);
  assert.equal(REVISION_REQUEST.safeParse({ folder: '/p', script, revision: { kind: 'whole' }, key: 'sk' }).success, false);
});

test('a part takes the pasted suggestions, up to 2 000 characters; past that it is refused before core', () => {
  const script = { chapters: ['A'], lines: [{ id: '01', chapter: 1, speaker: 'bia', text: 'Oi.' }] };
  const parsed = (revision: unknown) => REVISION_REQUEST.safeParse({ folder: '/p', script, revision });
  assert.equal(parsed({ kind: 'part', suggestions: 'x'.repeat(2000), instruction: 'curto' }).success, true);
  assert.equal(parsed({ kind: 'blocks' }).success, true);
  const long = parsed({ kind: 'part', suggestions: 'x'.repeat(2001) });
  assert.equal(long.success, false);
  assert.match(long.error!.issues[0]!.message, /2000/);
  assert.equal(parsed({ kind: 'part', suggestions: 3 }).success, false);
});
