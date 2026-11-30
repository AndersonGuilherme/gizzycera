import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Framing } from '../../../src/domain/camera/Framing.ts';
import type { PlannedShot } from '../../../src/domain/shot/ShotInput.ts';
import type { ShotFit } from '../../../src/domain/shot/ShotFraming.ts';
import type { ShotType } from '../../../src/domain/shot/ShotType.ts';
import type { FramedShot } from '../../../src/domain/shot/shotTightness.ts';
import { isVisible, visibleShots } from '../../../src/domain/shot/shotVisibility.ts';

const fit = (zoom: number, x = 0, y = 0): ShotFit => ({ framing: Framing.of({ zoom, x, y, rotation: 0 }), fell: false });
const shot = (type: ShotType, who: string[], from: number): PlannedShot => ({ from, sceneKey: 0, type, who, named: false });
const framed = (planned: PlannedShot, shotFit: ShotFit): FramedShot => ({ shot: planned, to: planned.from + 60, fit: shotFit });
/** The alternate frames at 1.6 (a medium that clears the text). */
const asMedium = (): ShotFit => fit(1.6);
const typesOf = (shots: readonly FramedShot[]) => shots.map(({ shot: one }) => `${one.type}${one.who.length ? ' ' + one.who.join('+') : ''}`);

test('a shot under 1.3 reads as the wide: it is not visible; a wide always is', () => {
  assert.equal(isVisible(fit(1.25), 'close'), false);
  assert.equal(isVisible(fit(1.3), 'close'), true);
  assert.equal(isVisible(fit(1), 'wide'), true);
});

test('a shot within 1.3× the zoom of the one before and centred within 10 % of it is a near copy', () => {
  assert.equal(isVisible(fit(1.8), 'close', fit(1.6).framing), false);
  assert.equal(isVisible(fit(1.8, 0.3), 'close', fit(1.6).framing), true, 'the centre moved 1/6 of the frame');
  assert.equal(isVisible(fit(2.2), 'close', fit(1.6).framing), true, '1.375× closer');
});

test('a close under the floor takes its medium; a medium under it becomes a wide', () => {
  const shots = [framed(shot('wide', [], 0), fit(1)), framed(shot('close', ['nina'], 60), fit(1.15)), framed(shot('medium', ['pino'], 120), fit(1.2))];
  const kept = visibleShots(shots, asMedium);
  assert.deepEqual(typesOf(kept), ['wide', 'medium nina', 'wide']);
  assert.equal(kept[1]!.fit.framing.zoom, 1.6);
  assert.equal(kept[2]!.fit.framing.zoom, 1);
});

test('a close whose medium is a near copy of the shot before becomes a wide', () => {
  const shots = [framed(shot('medium', ['nina'], 0), fit(1.6)), framed(shot('close', ['nina'], 60), fit(1.7))];
  assert.deepEqual(typesOf(visibleShots(shots, asMedium)), ['medium nina', 'wide']);
});

test('the shot before in another run does not count: a scene change is a visible cut', () => {
  const shots = [framed(shot('close', ['nina'], 0), fit(1.8)), framed({ ...shot('close', ['nina'], 60), sceneKey: 1 }, fit(1.8))];
  assert.deepEqual(visibleShots(shots, asMedium), shots);
});
