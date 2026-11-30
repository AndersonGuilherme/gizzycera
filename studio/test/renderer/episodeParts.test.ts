import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blocksOf, cutLabelOf, doneKeyOf, fullRenderOf, partRowOf } from '../../src/renderer/video/episodeParts.ts';
import type { EpisodePart } from '../../src/shared/episode.ts';
import type { VideoLine } from '../../src/shared/video.ts';

const LINES: readonly VideoLine[] = ['001', '002', '003', '004', '005'].map((lineId, index) => ({ lineId, number: index + 1, text: '', speakerName: 'Lia' }));
const part = (fields: Partial<EpisodePart> = {}): EpisodePart => ({ number: 1, id: 'part-1', from: '002', to: '004', lines: 3, seconds: 77.6, measured: true, status: 'draft', changed: false, ...fields });

test('a draft part: its line numbers, its rounded seconds, the draft chip, no badge and "mark as published"', () => {
  assert.deepEqual(partRowOf(part(), LINES, []), {
    number: 1, from: 2, to: 4, seconds: 78, statusKey: 'episode.status.draft', badgeKey: null, publishKey: 'episode.publish', url: null,
  });
});

test('a published part: the badge only when it changed, and then "publish again"; nothing to publish when it did not', () => {
  const changed = partRowOf(part({ status: 'published', changed: true }), LINES, []);
  assert.deepEqual([changed.statusKey, changed.badgeKey, changed.publishKey], ['episode.status.published', 'episode.changed', 'episode.publishAgain']);
  const current = partRowOf(part({ status: 'published' }), LINES, []);
  assert.deepEqual([current.badgeKey, current.publishKey], [null, null]);
});

test("a part's rendered video is its own (the full episode's is not); an unknown line id is shown as it is", () => {
  const rendered = [{ cut: 'full' as const, url: 'gizzy-media://full' }, { cut: 1, url: 'gizzy-media://p1' }];
  assert.equal(partRowOf(part(), LINES, rendered).url, 'gizzy-media://p1');
  assert.equal(partRowOf(part({ number: 2 }), LINES, rendered).url, null);
  assert.deepEqual([partRowOf(part({ from: 'x9' }), LINES, []).from], ['x9']);
});

test('the full render is disabled with the missing blocks named, in script order, and enabled when all are there', () => {
  assert.deepEqual(fullRenderOf({ hook: false, title: true, closing: false }), { disabled: true, missing: ['episode.block.hook', 'episode.block.closing'] });
  assert.deepEqual(fullRenderOf({ hook: true, title: true, closing: true }), { disabled: false, missing: [] });
});

test('the block status line: each block with its label and whether the episode has it', () => {
  assert.deepEqual(blocksOf({ hook: true, title: true, closing: false }), [
    { key: 'episode.block.hook', done: true }, { key: 'episode.block.title', done: true }, { key: 'episode.block.closing', done: false },
  ]);
});

test('the label of a cut names the part or the full episode', () => {
  assert.deepEqual(cutLabelOf({ part: 3 }), { key: 'episode.cut.part', values: { number: 3 } });
  assert.deepEqual(cutLabelOf({ full: true }), { key: 'episode.cut.full', values: {} });
});

test('a render that core skipped (nothing changed) says the video is up to date; any other says it is ready', () => {
  assert.equal(doneKeyOf({ video: '/p/output/video-part-1.mp4', captions: '/p/c.srt', skipped: true }), 'episode.upToDate');
  assert.equal(doneKeyOf({ video: '/p/output/video.mp4', captions: '/p/c.srt' }), 'render.done');
});
