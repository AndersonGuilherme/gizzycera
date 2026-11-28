import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { MotionMode } from '../../../src/domain/camera/MotionMode.ts';
import { WIND_LIMITS } from '../../../src/domain/safety/ElementMotion.ts';
import type { PropFacts } from '../../../src/domain/stage/ElementFacts.ts';
import { PropMotions, type MotionMoment } from '../../../src/domain/stage/PropMotions.ts';
import { PROP_MOTION_PRESETS } from '../../../src/domain/stage/propMotionPresets.ts';

const FACTS: PropFacts = {
  id: 'sample', names: { 'pt-BR': 'caixinha', en: 'little box' }, group: 'toys', tags: { 'pt-BR': ['caixa'], en: ['box'] }, size: 0.2,
  viewBox: { x: 0, y: 0, width: 100, height: 100 }, ground: { x: 50, y: 100 }, anchors: { grip: { x: 50, y: 50 } }, colors: {}, motions: {}, layer: 'front',
};
const KITE: PropFacts = { ...FACTS, motions: { flutter: { parts: ['tail'] }, sway: {} }, wind: 'flutter' };
const moment = (extra: Partial<MotionMoment> = {}): MotionMoment => ({ seconds: 0, phase: 0, windAngle: 0, open: 0, lit: true, moving: false, mode: 'standard', ...extra });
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

test('a spin the wind drives turns only while windy, at a speed scaled by the wind', () => {
  const PINWHEEL: PropFacts = { ...FACTS, motions: { spin: { parts: ['wheel'] } }, wind: 'spin' };
  assert.equal(PropMotions.posesOf(PINWHEEL, undefined, moment({ seconds: 1 }))['wheel'], undefined);
  assert.equal(PropMotions.posesOf(PINWHEEL, undefined, moment({ seconds: 1, windAngle: -6 }))['wheel']?.rotate, 45);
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
  assert.equal(PropMotions.posesOf(LAMP, undefined, moment({ lit: false }))['glow']?.opacity, 0.25);
  assert.equal(PropMotions.posesOf(LAMP, undefined, moment({ lit: true }))['glow']?.opacity, 1);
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
  const pose = PropMotions.posesOf(LANTERN, 'sway', moment({ open: 1, lit: false }));
  assert.deepEqual(pose['body'], { rotate: 10, opacity: 0.25 });
});

test('a motion the item does not describe is ignored', () => {
  assert.deepEqual(PropMotions.posesOf(FACTS, 'spin', moment({ seconds: 1 })), {});
});
