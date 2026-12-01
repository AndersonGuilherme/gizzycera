import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EpisodeUndo } from '../../src/renderer/editor/episodeUndo.ts';
import type { EpisodeSaved } from '../../src/renderer/editor/episodeLanding.ts';
import type { LineJson, ScriptJson } from '../../src/shared/script.ts';
import { fakeApi } from '../doubles/episodeSaves.ts';

const line = (id: string): LineJson => ({ id, chapter: 1, speaker: 'bia', text: `fala ${id}` });
const BEFORE: ScriptJson = { chapters: ['A'], lines: [line('01'), line('02')] };
const ONE_PART = { version: 1, parts: [{ id: 'part-1', from: '01', to: '02', status: 'published' }] };

// A part: two lines after the last part, and a new draft part over them.
const PART = {
  before: { script: BEFORE, episode: ONE_PART },
  after: { script: { ...BEFORE, lines: [...BEFORE.lines, line('03'), line('04')] }, episode: { ...ONE_PART, parts: [...ONE_PART.parts, { id: 'part-2', from: '03', to: '04', status: 'draft' }] } },
};
// The blocks: the hook and the title before the part, the closing after it.
const BLOCKS = {
  before: { script: BEFORE, episode: ONE_PART },
  after: {
    script: { ...BEFORE, lines: [line('05'), line('06'), ...BEFORE.lines, line('07')] },
    episode: { ...ONE_PART, blocks: { hook: { from: '05', to: '05' }, title: { from: '06', to: '06' }, closing: { from: '07', to: '07' } } },
  },
};
const copy = (script: ScriptJson): ScriptJson => JSON.parse(JSON.stringify(script));

function setup() {
  const { api, calls, saved } = fakeApi();
  const answers: EpisodeSaved[] = [];
  return { undo: new EpisodeUndo(api, '/p', (answer) => answers.push(answer)), calls, saved, answers };
}

for (const [kind, step] of [['part', PART], ['blocks', BLOCKS]] as const) {
  test(`${kind}: landing saves the new episode; undo back to the script before saves the previous episode.json, redo the new one`, async () => {
    const { undo, saved, calls, answers } = setup();
    await undo.land(step);
    assert.deepEqual(saved, [step.after.episode]);
    await undo.follow(copy(step.after.script));
    assert.equal(saved.length, 1, 'the landed script itself changes nothing');
    await undo.follow(step.before.script);
    assert.deepEqual(saved, [step.after.episode, step.before.episode], 'undo: the previous episode, as it was');
    await undo.follow(copy(step.before.script));
    assert.equal(saved.length, 2, 'once per undo');
    await undo.follow(copy(step.after.script));
    assert.deepEqual(saved.at(-1), step.after.episode, 'redo: the new episode again');
    assert.deepEqual(calls.filter((call) => !call.startsWith('script.check')), [
      `script.save /p ${step.after.script.lines.length}`, 'episode.save /p',
      `script.save /p ${step.before.script.lines.length}`, 'episode.save /p',
      `script.save /p ${step.after.script.lines.length}`, 'episode.save /p',
    ], 'the script first, then its episode, each time');
    assert.equal(answers.length, 3);
    assert.deepEqual(answers.map(({ failure }) => failure), [null, null, null]);
  });
}

test('a script that is neither side of the step (an edit after it) saves nothing', async () => {
  const { undo, saved } = setup();
  await undo.land(PART);
  await undo.follow({ ...BEFORE, lines: [line('01')] });
  assert.equal(saved.length, 1);
});

test('nothing landed: following the script saves nothing; a step without the episode before it is not undone', async () => {
  const { undo, saved } = setup();
  await undo.follow(BEFORE);
  assert.deepEqual(saved, []);
  await undo.land({ after: PART.after });
  await undo.follow(BEFORE);
  assert.deepEqual(saved, [PART.after.episode]);
});
