import { test } from 'node:test';
import assert from 'node:assert/strict';
import { minutesOf, secondsOfMinutes } from '../../src/renderer/idea/duration.ts';
import { draftProblems, emptyDraft } from '../../src/renderer/idea/ideaDraft.ts';
import { IDEA_LIMITS } from '../../src/shared/projects.ts';

const filled = { ...emptyDraft('pt-BR'), theme: 'Gatos', audience: 'jovens', tone: 'leve' };

test('the duration is typed in minutes, free: decimals allowed, kept as whole seconds', () => {
  assert.equal(secondsOfMinutes(1), 60);
  assert.equal(secondsOfMinutes(2.5), 150);
  assert.equal(secondsOfMinutes(0.25), 15);
  assert.equal(secondsOfMinutes(Number.NaN), Number.NaN);
  assert.equal(minutesOf(90), 1.5);
  assert.equal(minutesOf(Number.NaN), Number.NaN);
});

test('no 15-minute cap: a 40-minute or a 2-hour episode is a valid idea; only too short or absurd is refused', () => {
  assert.deepEqual(draftProblems({ ...filled, targetSeconds: secondsOfMinutes(40) }), []);
  assert.deepEqual(draftProblems({ ...filled, targetSeconds: secondsOfMinutes(120) }), []);
  assert.ok(IDEA_LIMITS.seconds.max >= 3 * 60 * 60, 'at least three hours');
  assert.deepEqual(draftProblems({ ...filled, targetSeconds: 5 }), ['targetSeconds']);
  assert.deepEqual(draftProblems({ ...filled, targetSeconds: Number.NaN }), ['targetSeconds']);
  assert.deepEqual(draftProblems({ ...filled, targetSeconds: IDEA_LIMITS.seconds.max + 1 }), ['targetSeconds']);
});
