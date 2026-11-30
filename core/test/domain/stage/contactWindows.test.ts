import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reachBlend, REACH_FRAMES } from '../../../src/domain/stage/contactMotion.ts';
import { windowOf, windowsOf, type ContactPlan } from '../../../src/domain/stage/contactWindows.ts';

// Review focus 4 (Task 5): a contact whose event comes in the last `rise` frames of a run still eases on and off inside
// the run, each ease taking half of what is left; with fewer than 4 frames left it is dropped (the check warns).
const RUN_END = 300;
const ENDS = [150, RUN_END];
const planAt = (frame: number, arrival = frame, rise?: number): ContactPlan =>
  ({ kind: 'tickle', actor: 'nina', target: 'fofo', anchor: 'belly', arm: 'right', side: 1, frame, arrival, ...(rise !== undefined && { rise }) });
// The ease's fastest step over `frames` frames: its steady glide (1 / 0.85 of the way per frame-share).
const easedLimit = (frames: number) => 1 / (0.85 * frames) + 1e-9;

/** The window of an event at `frame` (the hand arriving at `arrival`), checked over every frame to the run's end. */
function assertEases(frame: number, arrival: number, rise: number | undefined): void {
  const window = windowOf(planAt(frame, arrival, rise), ENDS)!;
  const fit = window.rise ?? REACH_FRAMES;
  assert.ok(fit >= 1 && fit <= Math.floor((RUN_END - frame) / 2), `from ${frame}: rise ${fit}`);
  assert.ok(window.end + fit <= RUN_END, `from ${frame}: eases off by ${window.end + fit}`);
  const blends = Array.from({ length: RUN_END - frame + 1 }, (_empty, index) => reachBlend(window, frame + index));
  const steps = blends.slice(1).map((blend, index) => Math.abs(blend - blends[index]!));
  assert.equal(blends[0], 0, `from ${frame}: none at the event`);
  assert.equal(blends.at(-1), 0, `from ${frame}: none at the run's end`);
  assert.ok(Math.max(...steps) <= easedLimit(fit), `from ${frame}: largest step ${Math.max(...steps)} over a ${fit}-frame ease`);
  assert.ok(Math.max(...blends) > 0, `from ${frame}: it does reach`);
}

for (const rise of [undefined, 16]) {
  test(`an event in the last ${rise ?? REACH_FRAMES} frames of the run eases on and off within the run, no jump (rise ${rise ?? 'default'})`, () => {
    const frames = Array.from({ length: (rise ?? REACH_FRAMES) - 3 }, (_empty, index) => RUN_END - (rise ?? REACH_FRAMES) + index);
    for (const frame of frames) [frame, frame + 2].forEach((arrival) => assertEases(frame, arrival, rise));
  });
}

test('with fewer than 4 frames left after its event, a contact is dropped', () => {
  for (const frame of [RUN_END - 3, RUN_END - 1, RUN_END]) assert.equal(windowOf(planAt(frame), ENDS), undefined, `from ${frame}`);
  assert.deepEqual(windowsOf([planAt(RUN_END - 2), planAt(0)], ENDS).map(({ start }) => start), [0]);
  assert.equal(windowOf(planAt(RUN_END - 4), ENDS)!.rise, 2);
});

test('a contact with room keeps its planned rise and its window', () => {
  assert.deepEqual(windowOf(planAt(0, 20), ENDS), { kind: 'tickle', actor: 'nina', target: 'fofo', anchor: 'belly', arm: 'right', side: 1, start: 0, reached: 32, end: 150 });
  assert.deepEqual(windowOf(planAt(160, 170, 13), ENDS), { ...windowOf(planAt(0, 20), ENDS), rise: 13, start: 160, reached: 183, end: RUN_END - 13 });
});
