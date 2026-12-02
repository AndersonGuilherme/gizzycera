import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readAloudText } from '../../src/renderer/media/takeReview.ts';

test('the text to read for a take has no beat brackets and no doubled spaces', () => {
  assert.equal(readAloudText('Eu achei [o mapa]!  Agora é só [seguir a trilha].'), 'Eu achei o mapa! Agora é só seguir a trilha.');
  assert.equal(readAloudText(' Oi. '), 'Oi.');
});
