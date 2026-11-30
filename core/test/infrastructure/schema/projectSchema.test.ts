import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectSchema } from '../../../src/infrastructure/schema/projectSchema.ts';

const base = { version: 2, title: 'Aula', format: 'lesson', language: 'pt-BR', aspect: '16:9', cast: ['nina'], voice: { provider: 'qwen' } };
const parse = (extra: object) => projectSchema.safeParse({ ...base, ...extra });

test('a project accepts a declared pacing', () => {
  assert.equal(parse({ pacing: 'tv' }).success, true);
});

test('a project rejects an unknown pacing', () => {
  assert.equal(parse({ pacing: 'fast' }).success, false);
});

test('a project without pacing still parses', () => {
  assert.equal(parse({}).success, true);
});
