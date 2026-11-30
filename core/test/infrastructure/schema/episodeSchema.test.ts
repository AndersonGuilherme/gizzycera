import { test } from 'node:test';
import assert from 'node:assert/strict';
import { episodeSchema } from '../../../src/infrastructure/schema/episodeSchema.ts';

const part = { id: 'p1', from: '01', to: '02', status: 'draft' };
const valid = { version: 1, parts: [part] };
const refused = (json: unknown) => assert.equal(episodeSchema.safeParse(json).success, false);

test('accepts a valid episode', () => {
  assert.equal(episodeSchema.safeParse(valid).success, true);
});

test('rejects a wrong version, id, status and extra key', () => {
  refused({ ...valid, version: 2 });
  refused({ ...valid, parts: [{ ...part, id: 'Parte 1' }] });
  refused({ ...valid, parts: [{ ...part, status: 'live' }] });
  refused({ ...valid, extra: 1 });
  refused({ ...valid, summary: { text: 'x'.repeat(1201), through: 'p1' } });
});
