import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VideoClock } from '../../../src/domain/video/VideoClock.ts';

test('the video gets a short silent lead-in and a tail around the timeline', () => {
  const clock = VideoClock.of(300);
  assert.equal(clock.leadIn(), 15);
  assert.equal(clock.durationInFrames(), 15 + 300 + 30);
});
test('a timeline frame lands lead-in frames later in the video', () => {
  assert.equal(VideoClock.of(300).toVideo(0), 15);
  assert.equal(VideoClock.of(300).toVideo(100), 115);
});
test('during the lead-in the timeline stays on its first frame; after it, it follows the video', () => {
  const clock = VideoClock.of(300);
  assert.equal(clock.toTimeline(0), 0);
  assert.equal(clock.toTimeline(14), 0);
  assert.equal(clock.toTimeline(15), 0);
  assert.equal(clock.toTimeline(16), 1);
  assert.equal(clock.toTimeline(340), 325);
});
test('an empty timeline still lasts at least one frame', () => {
  assert.equal(VideoClock.of(0).durationInFrames(), 45);
});
test('without a cut, the clock of the props is the plain one', () => {
  const [plain, fromProps] = [VideoClock.of(300), VideoClock.forProps({ totalFrames: 300 })];
  assert.equal(fromProps.durationInFrames(), plain.durationInFrames());
  assert.equal(fromProps.leadIn(), plain.leadIn());
  assert.equal(fromProps.toVideo(100), plain.toVideo(100));
});
test('a part cut holds its intro card in the lead-in and its call card in the tail', () => {
  const card = (seconds: number) => ({ kind: 'part' as const, text: 'Parte 2', seconds });
  const cut = { intro: card(1.2), outro: { ...card(3), kind: 'call' as const }, look: { background: '#000000', accent: '#ffffff', text: '#ffffff' } };
  const clock = VideoClock.forProps({ totalFrames: 300, cut });
  assert.equal(clock.leadIn(), 36);
  assert.equal(clock.durationInFrames(), 36 + 300 + 90);
  assert.equal(clock.toVideo(0), 36);
  assert.equal(clock.toTimeline(35), 0);
});
