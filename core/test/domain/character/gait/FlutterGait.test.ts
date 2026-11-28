import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAIT_LIMITS, gaitStyleOf } from '../../../../src/domain/character/gait/Gait.ts';
import { FLUTTER_GAITS, FlutterGait, type FlutterGaitName } from '../../../../src/domain/character/gait/FlutterGait.ts';

const SAMPLES = Array.from({ length: 241 }, (_empty, index) => index / 40); // 6 s, every 25 ms
const FRAMES = Array.from({ length: 181 }, (_empty, index) => index / 30); // 6 s of video frames
const GAITS: readonly FlutterGaitName[] = ['flutter', 'idle'];
const STYLES = [{ phase: 0, gentle: false }, { phase: 0, gentle: true }, gaitStyleOf('lulu', false), gaitStyleOf('lulu', true)];
const range = (values: readonly number[]) => Math.max(...values) - Math.min(...values);
const opens = (gait: FlutterGaitName, gentle = false) => SAMPLES.map((seconds) => FlutterGait.at(gait, seconds, { phase: 0, gentle }).wingOpen);

test('both flutter gaits stay at or under 2 Hz: the flutter at the cap, the idle at 0.3 Hz', () => {
  for (const [gait, { hertz }] of Object.entries(FLUTTER_GAITS)) assert.ok(hertz <= GAIT_LIMITS.hertz, gait);
  assert.deepEqual(FLUTTER_GAITS, { flutter: { hertz: 2 }, idle: { hertz: 0.3 } });
});

test('wingOpen stays within [0, 1] in every gait, style and moment', () => {
  const moments = GAITS.flatMap((gait) => STYLES.flatMap((style) => SAMPLES.map((seconds) => ({ gait, style, seconds }))));
  for (const { gait, style, seconds } of moments) {
    const { wingOpen } = FlutterGait.at(gait, seconds, style);
    assert.ok(wingOpen >= 0 && wingOpen <= 1, `${gait} at ${seconds}: ${wingOpen}`);
  }
});

// Spec §7: large coloured wings beating must not read as a flicker. They never close edge-on (they keep a good share
// of their area) and their area changes smoothly from one video frame to the next.
test('the wings never vanish edge-on and change smoothly from frame to frame', () => {
  for (const [gait, style] of GAITS.flatMap((gait) => STYLES.map((style) => [gait, style] as const))) {
    const values = FRAMES.map((seconds) => FlutterGait.at(gait, seconds, style).wingOpen);
    assert.ok(Math.min(...values) >= 0.45, `${gait}: the wings close to ${Math.min(...values)}`);
    const steps = values.slice(1).map((value, index) => Math.abs(value - values[index]!));
    assert.ok(Math.max(...steps) <= 0.11, `${gait}: a ${Math.max(...steps)} jump in one frame`);
  }
});

test('the flutter beats wide, open at the start, once every half second, the body lifting on the downstroke', () => {
  assert.equal(FlutterGait.at('flutter', 0).wingOpen, 1);
  assert.ok(range(opens('flutter')) > 0.45, 'the wings beat');
  const [now, later] = [FlutterGait.at('flutter', 0.37), FlutterGait.at('flutter', 0.37 + 0.5)];
  assert.ok(Math.abs(now.wingOpen - later.wingOpen) < 1e-9 && Math.abs(now.bodyY - later.bodyY) < 1e-9);
  const bobs = SAMPLES.map((seconds) => FlutterGait.at('flutter', seconds).bodyY);
  assert.ok(Math.max(...bobs.map(Math.abs)) <= 3 && range(bobs) > 5, 'a ±3 bob');
});

test('at rest the wings slowly open and close, at 0.3 Hz', () => {
  assert.ok(range(opens('idle')) > 0.3, 'the wings open and close');
  const [now, later] = [FlutterGait.at('idle', 1.1), FlutterGait.at('idle', 1.1 + 1 / 0.3)];
  assert.ok(Math.abs(now.wingOpen - later.wingOpen) < 1e-9);
  assert.ok(Math.abs(FlutterGait.at('idle', 1.1).wingOpen - FlutterGait.at('idle', 1.1 + 1 / 0.6).wingOpen) > 0.05, 'not faster');
});

test('a gentle flutter beats half as deep and slower, at 1.2 Hz', () => {
  assert.ok(range(opens('flutter', true)) <= range(opens('flutter')) / 2 + 1e-9);
  const gentle = { phase: 0, gentle: true };
  assert.ok(Math.abs(FlutterGait.at('flutter', 0.3, gentle).wingOpen - FlutterGait.at('flutter', 0.3 + 1 / 1.2, gentle).wingOpen) < 1e-9);
  assert.ok(Math.abs(FlutterGait.at('flutter', 0.3, gentle).wingOpen - FlutterGait.at('flutter', 0.3 + 0.5, gentle).wingOpen) > 0.05);
  assert.ok(range(opens('idle', true)) <= range(opens('idle')) / 2 + 1e-9, 'a calmer rest too');
});

test('each butterfly flutters at its own seeded phase', () => {
  assert.ok(Math.abs(FlutterGait.at('flutter', 0, { phase: 0.5, gentle: false }).wingOpen - FlutterGait.at('flutter', 0.25).wingOpen) < 1e-9);
  const [nina, lulu] = [gaitStyleOf('nina', false), gaitStyleOf('lulu', false)];
  assert.notEqual(FlutterGait.at('flutter', 1, nina).wingOpen, FlutterGait.at('flutter', 1, lulu).wingOpen);
});
