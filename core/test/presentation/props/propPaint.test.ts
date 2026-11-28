import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colorOf, paletteOf } from '../../../src/presentation/props/propPaint.ts';

test('a slot takes its palette colour, a script override wins, and a fixed colour stays', () => {
  const palette = paletteOf({ body: '#ff0000' }, { body: '#00ff00' });
  assert.equal(colorOf({ slot: 'body' }, palette), '#00ff00');
  assert.equal(colorOf({ color: '#123456' }, palette), '#123456');
  assert.equal(colorOf('none', palette), 'none');
});

test('a slot the palette does not own, even one named like an object method, paints nothing', () => {
  assert.equal(colorOf({ slot: 'constructor' }, {}), 'none');
  assert.equal(colorOf({ slot: 'toString' }, {}), 'none');
});
