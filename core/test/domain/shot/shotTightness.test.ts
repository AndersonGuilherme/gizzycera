import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Framing } from '../../../src/domain/camera/Framing.ts';
import type { PlannedShot } from '../../../src/domain/shot/ShotInput.ts';
import type { ShotFit } from '../../../src/domain/shot/ShotFraming.ts';
import type { ShotType } from '../../../src/domain/shot/ShotType.ts';
import { inTightnessOrder, type FramedShot } from '../../../src/domain/shot/shotTightness.ts';

const fit = (zoom: number, fell = false): ShotFit => ({ framing: Framing.of({ zoom, x: 0, y: 0, rotation: 0 }), fell });
const shot = (type: ShotType, who: string[], from: number): PlannedShot => ({ from, sceneKey: 0, type, who, named: false });
const framed = (planned: PlannedShot, shotFit: ShotFit): FramedShot => ({ shot: planned, to: planned.from + 60, fit: shotFit });
/** Reframes at the cap it is given (a medium that fills its region at any zoom up to the cap). */
const atCap = (_shot: FramedShot, cap: number): ShotFit => fit(cap, false);

test('the reported cut: a close on nina at 1.40, then a medium on nina at 1.70, is reframed at most 0.85 × 1.40', () => {
  const shots = [framed(shot('close', ['nina'], 675), fit(1.4)), framed(shot('medium', ['nina'], 742), fit(1.7))];
  const [close, medium] = inTightnessOrder(shots, atCap);
  assert.equal(close, shots[0]);
  assert.equal(medium!.shot.type, 'medium');
  assert.ok(medium!.fit.framing.zoom <= 0.85 * 1.4 + 1e-9, `medium zoom ${medium!.fit.framing.zoom}`);
  assert.ok(medium!.fit.framing.zoom < close!.fit.framing.zoom);
});

test('a close that fell so far that 0.85 × its zoom is under 1.1: the medium is reframed as a wide', () => {
  const shots = [framed(shot('medium', ['nina'], 600), fit(1.7)), framed(shot('close', ['nina'], 675), fit(1.2, true))];
  const [medium] = inTightnessOrder(shots, atCap);
  assert.equal(medium!.shot.type, 'wide');
  assert.deepEqual(medium!.shot.who, []);
  assert.equal(medium!.fit.framing.zoom, 1);
  assert.equal(medium!.shot.from, 600);
});

test('a close kept as asked also bounds the medium to 0.85 × its zoom: a wider medium is left alone', () => {
  const kept = [framed(shot('close', ['nina'], 0), fit(2.2)), framed(shot('medium', ['nina'], 60), fit(1.7))];
  assert.deepEqual(inTightnessOrder(kept, atCap), kept);
  const loose = [framed(shot('close', ['nina'], 0), fit(1.4)), framed(shot('reaction', ['nina'], 30), fit(1.6)), framed(shot('medium', ['nina'], 60), fit(1.7))];
  assert.ok(Math.abs(inTightnessOrder(loose, atCap)[2]!.fit.framing.zoom - 0.85 * 1.4) < 1e-9);
});

test('only a close on the same subject in the same run bounds a medium', () => {
  const shots = [
    framed(shot('close', ['fofo'], 0), fit(1.11, true)),
    framed({ ...shot('close', ['nina'], 60), sceneKey: 1 }, fit(1.11, true)),
    framed(shot('medium', ['nina'], 120), fit(1.7)),
  ];
  assert.deepEqual(inTightnessOrder(shots, atCap), shots);
});
