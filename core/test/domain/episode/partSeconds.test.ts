import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimatedPartSeconds, measuredPartSeconds } from '../../../src/domain/episode/partSeconds.ts';
import { lineSeconds } from '../../../src/domain/script/CameraCues.ts';
import { episodeProject } from '../../application/episode/episodeDoubles.ts';

const linesOf = (texts: Record<string, string>) => episodeProject(texts).script().lines().each();

test('the estimate is each line plus the pause after it, rounded to 0.1', () => {
  const project = episodeProject({ '1': 'Uma duas três quatro.', '2': 'Cinco seis sete oito nove?' });
  const lines = project.script().lines().each().slice(0, 2);
  const [first, second] = lines.map((line) => lineSeconds(line, project.language()));
  const expected = (first ?? 0) + 0.5 + (second ?? 0) + 0.65;
  assert.equal(estimatedPartSeconds(project, lines), Math.round(expected * 10) / 10);
});

test('measured seconds are the voices plus the pauses', () => {
  const project = episodeProject();
  assert.equal(measuredPartSeconds(project, linesOf({}).slice(1, 3), [2, 2]), 5);
});

test('no lines take no time', () => {
  assert.equal(estimatedPartSeconds(episodeProject(), []), 0);
});
