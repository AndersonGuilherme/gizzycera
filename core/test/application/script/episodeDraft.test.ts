import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partCandidates } from '../../../src/application/use-cases/script/episodeDraft.ts';
import { Idea } from '../../../src/domain/idea/Idea.ts';

const idea = Idea.fromJson({ format: 'story', aspect: '9:16', targetSeconds: 120, theme: 'T', audience: 'A', tone: 'B', language: 'pt-BR', episode: { mode: 'whole' } });
const scene = { type: 'scenario', background: { vector: 'room' }, characters: [] };
// Three words each: 3 / 1.8 s of speech; the second ends strongly, the third is followed by a scene opening.
const script = { lines: [
  { id: 'a', text: 'Um dois três.', scene },
  { id: 'b', text: 'Um dois três!' },
  { id: 'c', text: 'Um dois três.' },
  { id: 'd', text: 'Um dois três.', scene },
] };
const speech = 3 / 1.8;
const close = (actual: readonly number[], expected: readonly number[]) =>
  actual.forEach((value, index) => assert.ok(Math.abs(value - expected[index]!) < 1e-9, `${index}: ${value} vs ${expected[index]}`));

test('a candidate lasts its words at the language pace plus the pause the check uses (the audience line pause)', () => {
  const kids = partCandidates(script, { idea, audience: 'kids' });
  assert.deepEqual(kids.map(({ id, opensScene }) => [id, opensScene]), [['a', true], ['b', false], ['c', false], ['d', true]]);
  close(kids.map(({ seconds }) => seconds), [speech + 0.25, speech + 0.25 * 1.3, speech + 0.25 + 0.3, speech + 0.25]);
  close(partCandidates(script, { idea, audience: 'general' }).map(({ seconds }) => seconds), [speech + 0.2, speech + 0.26, speech + 0.5, speech + 0.2]);
});

test('the project voice line pause wins; without an audience, the default one', () => {
  close(partCandidates(script, { idea, voice: { provider: 'qwen', linePause: 0 } }).map(({ seconds }) => seconds), [speech, speech, speech, speech]);
  close(partCandidates(script, { idea }).map(({ seconds }) => seconds), [speech + 0.5, speech + 0.65, speech + 0.8, speech + 0.5]);
});

test('what is not a line with an id is left out', () => {
  assert.deepEqual(partCandidates({ lines: [{ text: 'sem id' }, 3, { id: 'x', text: '' }] }, { idea }).map(({ id }) => id), ['x']);
  assert.deepEqual(partCandidates(undefined, { idea }), []);
});
