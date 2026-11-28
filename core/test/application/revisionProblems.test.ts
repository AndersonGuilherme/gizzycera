import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readableProblem, requireLoadable } from '../../src/application/use-cases/script/revisionProblems.ts';
import { scriptShapeOf } from '../../src/application/use-cases/script/revisionMerge.ts';

const SCRIPT = scriptShapeOf({ chapters: ['A'], lines: [{ id: '001', text: 'a' }, { id: '007', text: 'b' }] });

test('problems name the line by its number, as the editor shows it', () => {
  assert.equal(readableProblem('script.json › lines[1].pose: "dance" inválido', SCRIPT), 'Fala 2 › pose: "dance" inválido');
  assert.equal(readableProblem('script.json › lines[0]: obrigatório', SCRIPT), 'Fala 1: obrigatório');
  assert.equal(readableProblem('fala 007: o [trecho] não tem beat', SCRIPT), 'Fala 2: o [trecho] não tem beat');
  assert.equal(readableProblem('fala 999: sumiu', SCRIPT), 'fala 999: sumiu');
  assert.equal(readableProblem('cast/bia.json › rig: inválido', SCRIPT), 'cast/bia.json › rig: inválido');
});

test('a project that does not load is refused; a whole rewrite only needs the project and cast to load', () => {
  const review = { load: ['script.json › lines[1].pose: x'], check: [] };
  assert.throws(() => requireLoadable(review, 'stage', SCRIPT), /corrija primeiro:\n- Fala 2 › pose: x$/);
  assert.doesNotThrow(() => requireLoadable(review, 'whole', SCRIPT));
  assert.throws(() => requireLoadable({ load: ['cast/bia.json › rig: x'], check: [] }, 'whole', SCRIPT), /cast\/bia\.json/);
  assert.doesNotThrow(() => requireLoadable({ load: [], check: ['fala 001: x'] }, 'rewrite', SCRIPT));
});
