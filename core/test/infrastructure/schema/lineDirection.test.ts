import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineSchema } from '../../../src/infrastructure/schema/scriptSchema.ts';
import { lineToDomain } from '../../../src/infrastructure/schema/toDomain.ts';

const base = { id: '01', chapter: 1, speaker: 'fofo', text: 'Melhor eu ficar em casa.' };

test('a line takes a short free-text voice direction', () => {
  const parsed = lineSchema.parse({ ...base, direction: 'desanimado, evitando olhar para a Nina; pequena pausa antes' });
  assert.equal(lineToDomain(parsed).direction(), 'desanimado, evitando olhar para a Nina; pequena pausa antes');
  assert.equal(lineToDomain(lineSchema.parse(base)).direction(), undefined);
});

test('an empty or too long direction is refused in pt-BR', () => {
  const empty = lineSchema.safeParse({ ...base, direction: '  ' });
  assert.equal(empty.success, false);
  assert.match(empty.error?.issues[0]?.message ?? '', /direção/);
  const long = lineSchema.safeParse({ ...base, direction: 'x'.repeat(121) });
  assert.equal(long.success, false);
  assert.match(long.error?.issues[0]?.message ?? '', /120 caracteres/);
});
