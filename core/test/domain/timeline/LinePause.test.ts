import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pauseAfter, DEFAULT_LINE_PAUSE, linePauseOf } from '../../../src/domain/timeline/LinePause.ts';

const line = (text: string) => ({ text: () => text });

test('the pause after a line: the project pause (0.5 s by default), longer after a question or an exclamation', () => {
  assert.equal(DEFAULT_LINE_PAUSE, 0.5);
  assert.equal(pauseAfter(line('O Fofo tem um segredo.'), { linePause: 0.5, nextOpensScene: false }), 0.5);
  assert.equal(pauseAfter(line('Zero? Mas eu passei a semana inteira!'), { linePause: 0.5, nextOpensScene: false }), 0.65);
  assert.equal(pauseAfter(line('Viu, Fofo?'), { linePause: 0.4, nextOpensScene: false }), 0.52);
});

test('a new scene after the line adds 0.3 s; a pause of 0 is kept (the project asked for none)', () => {
  assert.equal(pauseAfter(line('Fim.'), { linePause: 0.5, nextOpensScene: true }), 0.8);
  assert.equal(pauseAfter(line('Fim!'), { linePause: 0, nextOpensScene: false }), 0);
});

test('the line pause of a project: its own value wins; else 0.35 s for a general audience, 0.45 s for kids, 0.5 s without one', () => {
  assert.equal(linePauseOf(undefined, 'general'), 0.35);
  assert.equal(linePauseOf(undefined, 'kids'), 0.45);
  assert.equal(linePauseOf(undefined, undefined), 0.5);
  assert.equal(linePauseOf(0.8, 'general'), 0.8);
});
