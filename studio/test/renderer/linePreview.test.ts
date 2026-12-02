import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAUSE_CHOICES, previewOf, previewSteps } from '../../src/renderer/editor/linePreview.ts';
import type { VoiceLine } from '../../src/shared/voices.ts';

const line = (lineId: string, audio: string | null, state: VoiceLine['state'] = 'done'): VoiceLine => ({ lineId, number: Number(lineId), speaker: 'bia', speakerName: 'Bia', text: 'Oi.', state, recorded: false, audio });
const LINES = [line('1', 'u1'), line('2', null, 'missing'), line('3', 'u3', 'stale'), line('4', 'u4')];

test('a line\'s preview: its audio (when made), its state, and the next line\'s audio for "fala → pausa → próxima"', () => {
  assert.deepEqual(previewOf(LINES, '3'), { audio: 'u3', state: 'stale', next: 'u4' });
  assert.deepEqual(previewOf(LINES, '1'), { audio: 'u1', state: 'done', next: null }, 'the next line has no audio yet');
  assert.deepEqual(previewOf(LINES, '4'), { audio: 'u4', state: 'done', next: null }, 'the last line');
  assert.deepEqual(previewOf(LINES, '9'), { audio: null, state: 'missing', next: null }, 'a line added since the voices were read');
});

test('the chain plays the line, waits the pause (with the line\'s extra hold), then plays the next line', () => {
  assert.deepEqual(previewSteps({ audio: 'u3', state: 'stale', next: 'u4' }, 0.26), [{ play: 'u3' }, { wait: 0.26 }, { play: 'u4' }]);
  assert.deepEqual(previewSteps({ audio: 'u1', state: 'done', next: null }, 0.2), [{ play: 'u1' }]);
  assert.deepEqual(previewSteps({ audio: null, state: 'missing', next: 'u4' }, 0.2), []);
});

test('the pauses offered for the whole project go from the tight conversational one to a slow one', () => {
  assert.deepEqual(PAUSE_CHOICES, [0.2, 0.25, 0.35, 0.5, 0.75]);
});
