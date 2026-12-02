import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderBlockers } from '../../src/renderer/video/renderReadiness.ts';
import type { VideoDocument } from '../../src/shared/video.ts';

const lines = ['a', 'b', 'c', 'd'].map((lineId, index) => ({ lineId, number: index + 1, text: '', speakerName: '' }));
const ready = {
  folder: '/p', title: 'T', projectAspect: '9:16', aspect: '9:16', motion: 'standard', lines,
  check: { errors: [], warnings: [] }, missing: { voices: [], staleVoices: [], images: [], staleImages: [], blockedImages: [] },
  stages: [], montage: { video: {}, files: {}, seconds: 10 }, failure: null, rendered: [], renders: [],
} as const satisfies VideoDocument;

test('everything made: nothing blocks "Gerar vídeo"', () => {
  assert.deepEqual(renderBlockers(ready, false), []);
});

test('two of four lines recorded: exactly the two others are missing, by their numbers', () => {
  const document: VideoDocument = { ...ready, missing: { ...ready.missing, voices: ['b', 'd'] }, montage: null, failure: { message: '', details: [], voices: ['b', 'd'] } };
  assert.deepEqual(renderBlockers(document, false), [{ reason: 'voices', count: 2, lines: '2, 4' }]);
});

test('check errors, a montage that failed for another reason and another render running each block it, with the reason', () => {
  const failing: VideoDocument = { ...ready, check: { errors: [{ line: 'a', message: 'x' }, { line: '', message: 'y' }], warnings: [] } };
  assert.deepEqual(renderBlockers(failing, false), [{ reason: 'check', count: 2, lines: '' }]);
  const broken: VideoDocument = { ...ready, montage: null, failure: { message: 'boom', details: [], voices: [] } };
  assert.deepEqual(renderBlockers(broken, false), [{ reason: 'montage', count: 0, lines: '' }]);
  assert.deepEqual(renderBlockers(ready, true), [{ reason: 'busy', count: 0, lines: '' }]);
});
