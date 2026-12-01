import { test } from 'node:test';
import assert from 'node:assert/strict';
import { landerOf, type AiApplied } from '../../src/renderer/editor/aiLander.ts';
import type { EpisodeStep } from '../../src/renderer/editor/episodeUndo.ts';
import type { ScriptJson } from '../../src/shared/script.ts';
import type { RevisedScript, RevisionFields } from '../../src/shared/scriptAi.ts';

const SENT: ScriptJson = { chapters: ['A'], lines: [{ id: '01', chapter: 1, speaker: 'bia', text: 'Oi.', scene: { type: 'talk' } }] };
const LONGER: ScriptJson = { ...SENT, lines: [...SENT.lines, { id: '02', chapter: 1, speaker: 'bia', text: 'Nova.' }] };
const BEFORE = { version: 1, parts: [{ id: 'part-1', from: '01', to: '01', status: 'draft' }] };
const AFTER = { ...BEFORE, parts: [...BEFORE.parts, { id: 'part-2', from: '02', to: '02', status: 'draft' }] };

// The hook's landing with recording sinks: the editor's script, what was applied, closed, and the episode steps.
function setup() {
  let script = SENT;
  const steps: EpisodeStep[] = [];
  const applied: AiApplied[] = [];
  let closed = 0;
  const land = landerOf({
    edit: (change) => void (script = change(script)), current: () => script, applied: (given) => applied.push(given),
    close: () => void (closed += 1), episode: (step) => steps.push(step),
  });
  return { land, steps, applied, closed: () => closed, script: () => script };
}

const run = (revision: RevisionFields, revised: RevisedScript) => {
  const landing = setup();
  landing.land({ folder: '/p', script: SENT, revision }, revised);
  return landing;
};

test('an accepted part lands once and hands its episode step (before and after) to be saved exactly once', () => {
  const { steps, applied, closed, script } = run({ kind: 'part', suggestions: 'o gato voa' }, { script: LONGER, episode: AFTER, episodeBefore: BEFORE, repairs: 0, calls: 1 });
  assert.deepEqual(script(), LONGER);
  assert.deepEqual(steps, [{ before: { script: SENT, episode: BEFORE }, after: { script: LONGER, episode: AFTER } }]);
  assert.deepEqual([applied.length, applied[0]!.key, applied[0]!.count, applied[0]!.whole, closed()], [1, 'scriptAi.applied.part', 1, true, 1]);
});

test('the blocks too; without the episode before it the step has no undo side', () => {
  const { steps } = run({ kind: 'blocks' }, { script: LONGER, episode: AFTER, repairs: 0, calls: 1 });
  assert.deepEqual(steps, [{ after: { script: LONGER, episode: AFTER } }]);
});

test('the kinds without an episode never save one', () => {
  for (const revision of [{ kind: 'continue', count: 1 }, { kind: 'whole' }, { kind: 'rewrite', lineIds: ['01'] }, { kind: 'stage', lineIds: ['01'] }] as const) {
    const { steps, applied } = run(revision, { script: LONGER, repairs: 0, calls: 1 });
    assert.deepEqual(steps, [], revision.kind);
    assert.equal(applied.length, 1);
  }
});

test('when the episode before could not be kept, the step has no undo side and the notice says so', () => {
  const { steps, applied } = run({ kind: 'part' }, { script: LONGER, episode: AFTER, episodeBeforeProblem: 'Não deu para guardar o episode.json de antes', repairs: 0, calls: 1 });
  assert.deepEqual(steps, [{ after: { script: LONGER, episode: AFTER } }]);
  assert.equal(applied[0]!.warning, 'Não deu para guardar o episode.json de antes');
  assert.equal(run({ kind: 'continue', count: 1 }, { script: LONGER, repairs: 0, calls: 1 }).applied[0]!.warning, undefined);
});
