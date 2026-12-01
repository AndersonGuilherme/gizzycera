import { test } from 'node:test';
import assert from 'node:assert/strict';
import { landedScript, landsWhole } from '../../src/renderer/editor/aiLanding.ts';
import { withImageOnDisk } from '../../src/renderer/editor/linkedImages.ts';
import type { LineJson, ScriptJson } from '../../src/shared/script.ts';

const scenario = (vector: string, image?: string) => ({ type: 'scenario', background: { vector, ...(image ? { image } : {}) }, characters: [] });
const line = (id: string, fields: Partial<LineJson> = {}): LineJson => ({ id, chapter: 1, speaker: 'bia', text: `fala ${id}`, ...fields });

// What was sent to the AI, and the same script after a scenario job linked line 02's image during the run.
const SENT: ScriptJson = { chapters: ['A'], lines: [line('01', { scene: scenario('room') }), line('02', { scene: scenario('street') }), line('03')] };
const DISK: ScriptJson = { ...SENT, lines: SENT.lines.map((each) => (each.id === '02' ? line('02', { scene: scenario('street', 'scenes/02.png') }) : each)) };
const RELINKED = withImageOnDisk(SENT, DISK, '02');
const imageOf = (script: ScriptJson, id: string) => ((script.lines.find((each) => each.id === id)?.scene as { background?: { image?: string } } | undefined)?.background?.image);

test('continue: only the new lines are put after the current script; a link made during the run survives', () => {
  const revised = { ...SENT, lines: [...SENT.lines, line('04', { text: 'nova' })] };
  const { script, changed } = landedScript({ kind: 'continue' }, { sent: SENT, current: RELINKED, revised });
  assert.deepEqual(script.lines.map(({ id }) => id), ['01', '02', '03', '04']);
  assert.equal(imageOf(script, '02'), 'scenes/02.png');
  assert.equal(changed, true);
});

test('continue: a new line whose id the current script took meanwhile gets the next free id', () => {
  const current = { ...SENT, lines: [...SENT.lines, line('04', { text: 'minha' })] };
  const revised = { ...SENT, lines: [...SENT.lines, line('04', { text: 'nova' })] };
  const { script } = landedScript({ kind: 'continue' }, { sent: SENT, current, revised });
  assert.deepEqual(script.lines.map(({ id, text }) => `${id}:${text}`), ['01:fala 01', '02:fala 02', '03:fala 03', '04:minha', '05:nova']);
});

test('rewrite and stage: only the chosen lines are replaced, by id, on the current script', () => {
  const revised = { ...SENT, lines: SENT.lines.map((each) => (each.id === '03' ? { ...each, text: 'reescrita' } : { ...each, text: 'velha' })) };
  const { script, changed } = landedScript({ kind: 'rewrite', lineIds: ['03'] }, { sent: SENT, current: RELINKED, revised });
  assert.deepEqual(script.lines.map(({ text }) => text), ['fala 01', 'fala 02', 'reescrita']);
  assert.equal(imageOf(script, '02'), 'scenes/02.png');
  assert.equal(changed, true);
  const staged = { ...SENT, lines: SENT.lines.map((each) => (each.id === '02' ? { ...each, expression: 'happy' } : each)) };
  const after = landedScript({ kind: 'stage', lineIds: ['02'] }, { sent: SENT, current: RELINKED, revised: staged }).script;
  assert.equal(after.lines[1]!.expression, 'happy');
  assert.equal(imageOf(after, '02'), 'scenes/02.png', 'the staged line keeps its image when its scenario stays');
});

test('whole: the new script, keeping the image links of the current scenes; it says whether the script changed during the run', () => {
  const revised: ScriptJson = { chapters: ['B'], lines: [line('01', { scene: scenario('park') }), line('02', { scene: scenario('street') })] };
  const { script, changed } = landedScript({ kind: 'whole' }, { sent: SENT, current: RELINKED, revised });
  assert.deepEqual(script.chapters, ['B']);
  assert.equal(imageOf(script, '02'), 'scenes/02.png');
  assert.equal(imageOf(script, '01'), undefined);
  assert.equal(changed, true);
  assert.equal(landedScript({ kind: 'whole' }, { sent: SENT, current: SENT, revised }).changed, false);
});

test('a part or the blocks: the AI script lands whole (lines go in before the closing, blocks are replaced), links kept', () => {
  const revised: ScriptJson = { ...SENT, lines: [line('00', { scene: scenario('hook') }), ...SENT.lines, line('04', { scene: scenario('park') })] };
  for (const kind of ['part', 'blocks'] as const) {
    const { script, changed } = landedScript({ kind }, { sent: SENT, current: RELINKED, revised });
    assert.deepEqual(script.lines.map(({ id }) => id), ['00', '01', '02', '03', '04']);
    assert.equal(imageOf(script, '02'), 'scenes/02.png');
    assert.equal(changed, true);
    assert.equal(landsWhole(kind), true);
  }
  assert.deepEqual([landsWhole('whole'), landsWhole('continue'), landsWhole('rewrite')], [true, false, false]);
});
