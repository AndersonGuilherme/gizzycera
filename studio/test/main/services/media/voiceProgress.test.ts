import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { VoiceProgress } from '../../../../src/shared/voices.ts';
import { voiceProgress } from '../../../../src/main/services/media/voiceProgress.ts';

test('each step of a voice job carries the lines still slow so far, and the end keeps them', () => {
  const told: VoiceProgress[] = [];
  const progress = voiceProgress((step) => told.push(step), '');
  progress.line({ done: 1, total: 3, lineId: '1', slow: false });
  progress.line({ done: 2, total: 3, lineId: '2', slow: true });
  progress.line({ done: 3, total: 3, lineId: '3' });
  progress.ended();
  assert.deepEqual(told, [
    { done: 1, total: 3, lineId: '1' },
    { done: 2, total: 3, lineId: '2', slow: ['2'] },
    { done: 3, total: 3, lineId: '3', slow: ['2'] },
    { done: 3, total: 3, lineId: '3', slow: ['2'], ended: true },
  ]);
});

test('a job that ends before any line tells only its end, with the line asked', () => {
  const told: VoiceProgress[] = [];
  voiceProgress((step) => told.push(step), '4').ended();
  assert.deepEqual(told, [{ done: 0, total: 0, lineId: '4', ended: true }]);
});
