import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line } from '../../../src/domain/script/Line.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';

test('Line.stageChanges() hands back only the stage fields of the line', () => {
  const line = Line.of(CharacterId.of('nina'), { id: '01', chapter: Chapter.of(1), text: 'Oi.', pose: 'wave', lights: 'off', moves: [{ who: 'ball', path: 'fall' }] });
  assert.deepEqual(line.stageChanges(), { lights: 'off', moves: [{ who: 'ball', path: 'fall' }] });
  assert.deepEqual(Line.of(CharacterId.of('nina'), { id: '02', chapter: Chapter.of(1), text: 'Oi.' }).stageChanges(), {});
});
