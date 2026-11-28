import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { MotionMode } from '../../../src/domain/camera/MotionMode.ts';
import { WIND_LIMITS } from '../../../src/domain/safety/ElementMotion.ts';
import type { PropFacts } from '../../../src/domain/stage/ElementFacts.ts';
import type { PartPoses } from '../../../src/domain/stage/PartPose.ts';
import { PropMotions, type MotionMoment } from '../../../src/domain/stage/PropMotions.ts';
import { PROP_MOTION_PRESETS } from '../../../src/domain/stage/propMotionPresets.ts';
import { WindSway } from '../../../src/domain/stage/WindSway.ts';

const FACTS: PropFacts = {
  id: 'sample', names: { 'pt-BR': 'caixinha', en: 'little box' }, group: 'toys', tags: { 'pt-BR': ['caixa'], en: ['box'] }, size: 0.2,
  viewBox: { x: 0, y: 0, width: 100, height: 100 }, ground: { x: 50, y: 100 }, anchors: { grip: { x: 50, y: 50 } }, colors: {}, motions: {}, layer: 'front',
};
const KITE: PropFacts = { ...FACTS, motions: { flutter: { parts: ['tail'] }, sway: {} }, wind: 'flutter' };
const moment = (extra: Partial<MotionMoment> = {}): MotionMoment => ({ seconds: 0, phase: 0, windAngle: 0, open: 0, lit: 1, moving: false, mode: 'standard', windStrength: 1, ...extra });
const over = (pick: (seconds: number) => number) => Array.from({ length: 301 }, (_v, i) => pick(i / 30));

test('every repeating preset stays at or under the 1 Hz wind cap', () => {
  for (const [motion, preset] of Object.entries(PROP_MOTION_PRESETS)) assert.ok(preset.hertz <= WIND_LIMITS.hertz, motion);
});

// F9: own motion plus the wind is capped at the spec's 12° (6° gentle); F10: own = wind runs once.
test('a flutter waves its parts at most 10° plus half the wind, capped at 12°', () => {
  const angles = over((seconds) => PropMotions.posesOf(KITE, 'flutter', moment({ seconds, windAngle: 12 }))['tail']?.rotate ?? 0);
  assert.ok(Math.max(...angles.map(Math.abs)) <= 12 + 1e-9);
  assert.ok(Math.max(...angles) > 11.9);
});

test('a calm flutter waves 10° and the kite flutters once when its own motion is the wind motion', () => {
  const calm = over((seconds) => PropMotions.posesOf(KITE, 'flutter', moment({ seconds }))['tail']?.rotate ?? 0);
  assert.ok(Math.abs(Math.max(...calm.map(Math.abs)) - 10) < 0.05);
  const once = PropMotions.posesOf(KITE, 'flutter', moment({ seconds: 0, windAngle: 4 }))['tail']?.rotate;
  assert.equal(once, 2);
});

test('the wind in gentle motion stays at or under 6°', () => {
  const swaying: PropFacts = { ...FACTS, motions: { sway: {} }, wind: 'sway' };
  const angles = over((seconds) => PropMotions.posesOf(swaying, 'sway', moment({ seconds, windAngle: 6, mode: 'gentle' }))['']?.rotate ?? 0);
  assert.ok(Math.max(...angles.map(Math.abs)) <= 6 + 1e-9);
});

test('a sway repeats every 2.5 s and gentle motion halves it', () => {
  const sway = (seconds: number, mode: MotionMode = 'standard') => PropMotions.posesOf(KITE, 'sway', moment({ seconds, mode }))['']?.rotate ?? 0;
  assert.ok(Math.abs(sway(0.4) - sway(2.9)) < 1e-9);
  assert.ok(Math.max(...over((seconds) => Math.abs(sway(seconds, 'gentle')))) <= 2 + 1e-9);
});

test('a spin turns 90° a second (45° in gentle motion); an item that spins when it travels spins only while moving', () => {
  const BALL: PropFacts = { ...FACTS, motions: { spin: { parts: ['ball'] } }, travel: 'spin' };
  assert.equal(PropMotions.posesOf(BALL, undefined, moment({ seconds: 1, moving: true }))['ball']?.rotate, 90);
  assert.equal(PropMotions.posesOf(BALL, undefined, moment({ seconds: 1, moving: true, mode: 'gentle' }))['ball']?.rotate, 45);
  assert.equal(PropMotions.posesOf(BALL, undefined, moment({ seconds: 1 }))['ball'], undefined);
});

test('a spin the wind drives turns only once the wind has blown, by how much it has blown', () => {
  const PINWHEEL: PropFacts = { ...FACTS, motions: { spin: { parts: ['wheel'] } }, wind: 'spin' };
  assert.equal(PropMotions.posesOf(PINWHEEL, undefined, moment({ seconds: 1 }))['wheel'], undefined);
  assert.equal(PropMotions.posesOf(PINWHEEL, undefined, moment({ seconds: 9, windAngle: -6, windSeconds: 0.5 }))['wheel']?.rotate, 45);
  // gentle halves the speed once: windSeconds is the strength blown, free of the mode
  assert.equal(PropMotions.posesOf(PINWHEEL, undefined, moment({ seconds: 9, windAngle: -3, windSeconds: 0.5, mode: 'gentle' }))['wheel']?.rotate, 22.5);
});

const PINWHEEL: PropFacts = { ...FACTS, motions: { spin: { parts: ['wheel'] } }, wind: 'spin' };
const windSpin = (seconds: number, strength: (since: number) => number, blown: (since: number) => number) =>
  PropMotions.posesOf(PINWHEEL, undefined, moment({
    seconds, windAngle: WindSway.of({ strength: strength(seconds), side: 1 }, 'standard').angleAt(seconds, 0), windSeconds: blown(seconds),
  }))['wheel']?.rotate ?? 0;
const steps = (from: number, to: number) => Array.from({ length: Math.round((to - from) * 30) }, (_v, i) => from + i / 30);
const fastest = (angle: (seconds: number) => number, from: number, to: number) =>
  Math.max(...steps(from, to).map((seconds) => Math.abs(angle(seconds + 1 / 30) - angle(seconds))));

test('a wind spin never turns faster than 90° a second, even a minute into the wind', () => {
  const angle = (seconds: number) => windSpin(seconds, (since) => WindSway.rampedStrength(0, 1, since), (since) => WindSway.blownSeconds(0, 1, since));
  assert.ok(fastest(angle, 59, 61) <= 90 / 30 + 1e-9);
  assert.ok(fastest(angle, 0, 3) <= 90 / 30 + 1e-9);
  assert.equal(angle(0), 0);
});

test('a wind spin ramps down when the wind stops and keeps its angle, with no snap', () => {
  const blownBefore = WindSway.blownSeconds(0, 1, 10);
  const angle = (seconds: number) => windSpin(seconds,
    (since) => (since < 10 ? WindSway.rampedStrength(0, 1, since) : WindSway.rampedStrength(1, 0, since - 10)),
    (since) => (since < 10 ? WindSway.blownSeconds(0, 1, since) : blownBefore + WindSway.blownSeconds(1, 0, since - 10)));
  assert.ok(fastest(angle, 8, 14) <= 90 / 30 + 1e-9);
  assert.ok(Math.abs(angle(13) - angle(14)) < 1e-9);
  assert.ok(angle(14) > 0);
});

test('a travel spin counts from when the move started, so it does not snap', () => {
  const BALL: PropFacts = { ...FACTS, motions: { spin: { parts: ['ball'] } }, travel: 'spin' };
  assert.equal(PropMotions.posesOf(BALL, undefined, moment({ seconds: 7, moving: true, travelSeconds: 0 }))['ball']?.rotate, 0);
  assert.equal(PropMotions.posesOf(BALL, undefined, moment({ seconds: 7, moving: true, travelSeconds: 0.5 }))['ball']?.rotate, 45);
});

const turnOf = (poses: PartPoses, part: string) => poses[part]?.rotate ?? 0;

// Spec §7: wind sway ramps in and out, so a sway or flutter only the wind drives grows and fades with the wind.
test('a sway or flutter only the wind drives does not pop in or out when the wind starts or stops', () => {
  for (const motion of ['sway', 'flutter'] as const) {
    const FLAG: PropFacts = { ...FACTS, motions: { [motion]: { parts: ['cloth'] } }, wind: motion };
    const shown = (strength: number, seconds: number) => {
      const windAngle = WindSway.of({ strength, side: 1 }, 'standard').angleAt(seconds, 0);
      return turnOf(PropMotions.posesOf(FLAG, undefined, moment({ seconds, windAngle, windStrength: strength, phase: Math.PI / 2 })), 'cloth');
    };
    const starting = (seconds: number) => shown(seconds < 0 ? 0 : WindSway.rampedStrength(0, 1, seconds), seconds);
    const stopping = (seconds: number) => shown(WindSway.rampedStrength(1, 0, seconds - 10), seconds);
    assert.ok(fastest(starting, -0.5, 3) <= 2.5, `${motion} start`);
    assert.ok(fastest(stopping, 8, 13) <= 2.5, `${motion} stop`);
    assert.equal(stopping(12), 0, motion);
  }
});

// F9 on what the viewer sees: a part's turn is the whole item's turn plus its own (PartPose.ts).
test('the kite tail shown in the wind (own sway on the whole kite, wind flutter on the tail) stays at or under 12°, 6° gentle', () => {
  for (const [mode, cap] of [['standard', 12], ['gentle', 6]] as const) {
    const shown = over((seconds) => {
      const windAngle = WindSway.of({ strength: 1, side: 1 }, mode).angleAt(seconds, 0.7);
      const poses = PropMotions.posesOf(KITE, 'sway', moment({ seconds, windAngle, mode, phase: 1.3 }));
      return turnOf(poses, '') + turnOf(poses, 'tail');
    });
    assert.ok(Math.max(...shown.map(Math.abs)) <= cap + 1e-9, mode);
    assert.ok(Math.max(...shown) > cap - 0.1, mode);
  }
});

test('the whole item leaning against the wind leaves its parts the room that is left under the cap', () => {
  const TREE: PropFacts = { ...FACTS, motions: { sway: {}, flutter: { parts: ['leaves'] } }, wind: 'sway' };
  const poses = PropMotions.posesOf(TREE, 'flutter', moment({ seconds: 0.3125, windAngle: 12 }));
  assert.ok(Math.abs(turnOf(poses, '')) <= 12 + 1e-9);
  assert.ok(Math.abs(turnOf(poses, '') + turnOf(poses, 'leaves')) <= 12 + 1e-9);
});

test('a bob lifts the whole item by 3% of its height', () => {
  const BUOY: PropFacts = { ...FACTS, motions: { bob: {} } };
  const lifts = over((seconds) => PropMotions.posesOf(BUOY, 'bob', moment({ seconds }))['']?.dy ?? 0);
  assert.ok(Math.abs(Math.min(...lifts) + 3) < 0.05);
  const gentle = over((seconds) => Math.abs(PropMotions.posesOf(BUOY, 'bob', moment({ seconds, mode: 'gentle' }))['']?.dy ?? 0));
  assert.ok(Math.max(...gentle) <= 1.5 + 1e-9);
});

test('open turns or squeezes its part by how open it is; light dims an unlit part', () => {
  const DOOR: PropFacts = { ...FACTS, motions: { open: { parts: ['leaf'], squeeze: 0.15 } } };
  assert.equal(PropMotions.posesOf(DOOR, undefined, moment({ open: 0 }))['leaf']?.scaleX, 1);
  assert.equal(PropMotions.posesOf(DOOR, undefined, moment({ open: 1 }))['leaf']?.scaleX, 0.15);
  const LAMP: PropFacts = { ...FACTS, motions: { light: { parts: ['glow'] } } };
  assert.equal(PropMotions.posesOf(LAMP, undefined, moment({ lit: 0 }))['glow']?.opacity, 0.25);
  assert.equal(PropMotions.posesOf(LAMP, undefined, moment({ lit: 1 }))['glow']?.opacity, 1);
  // half way through its ramp, half way from dim to full
  assert.equal(PropMotions.posesOf(LAMP, undefined, moment({ lit: 0.5 }))['glow']?.opacity, 0.625);
});

// F10: a squeeze alone does not also turn; a given angle (or no squeeze) turns.
test('open with a squeeze does not turn; open turns by its angle, or −100° by default', () => {
  const DOOR: PropFacts = { ...FACTS, motions: { open: { parts: ['leaf'], squeeze: 0.15 } } };
  assert.equal(PropMotions.posesOf(DOOR, undefined, moment({ open: 1 }))['leaf']?.rotate, undefined);
  const LID: PropFacts = { ...FACTS, motions: { open: { parts: ['lid'] } } };
  assert.equal(PropMotions.posesOf(LID, undefined, moment({ open: 0.5 }))['lid']?.rotate, -50);
  const BOOK: PropFacts = { ...FACTS, motions: { open: { parts: ['cover'], angle: 80, squeeze: 0.5 } } };
  assert.deepEqual(PropMotions.posesOf(BOOK, undefined, moment({ open: 1 }))['cover'], { rotate: 80, scaleX: 0.5 });
});

test('poses on the same part add their turns and multiply their squeeze and fade', () => {
  const LANTERN: PropFacts = { ...FACTS, motions: { sway: { parts: ['body'] }, open: { parts: ['body'], angle: 10 }, light: { parts: ['body'] } } };
  const pose = PropMotions.posesOf(LANTERN, 'sway', moment({ open: 1, lit: 0 }));
  assert.deepEqual(pose['body'], { rotate: 10, opacity: 0.25 });
});

test('a motion the item does not describe is ignored', () => {
  assert.deepEqual(PropMotions.posesOf(FACTS, 'spin', moment({ seconds: 1 })), {});
});
