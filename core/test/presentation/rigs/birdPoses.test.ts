import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POSES } from '../../../src/domain/cast/PoseAndExpression.ts';
import { BirdGait } from '../../../src/domain/character/gait/BirdGait.ts';
import { gaitStyleOf } from '../../../src/domain/character/gait/Gait.ts';
import { Silhouette } from '../../../src/domain/drawing/Silhouette.ts';
import { motionOf } from '../../../src/presentation/rigs/animals/animalLook.ts';
import { FLIGHT_SPREAD, birdPoseAt, isFlying, wingsOf } from '../../../src/presentation/rigs/bird/birdPoses.ts';
import { BIRD } from '../../../src/presentation/rigs/bird/designs/bird.ts';
import { FAR_WING } from '../../../src/presentation/rigs/bird/parameters.ts';
import { RigCatalogFromRegistry } from '../../../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../../src/presentation/rigs/rigRegistry.ts';

const SAMPLES = Array.from({ length: 60 }, (_empty, index) => index / 30);

test('a cast-member bird moved by the stage flies: the wings spread and beat with the fly gait', () => {
  const motion = motionOf({ moving: true }, BIRD.travel);
  assert.equal(motion, 'fly');
  assert.ok(isFlying(motion) && !isFlying('hop') && !isFlying(undefined));
  for (const seconds of [0, 0.1, 0.2, 0.35]) {
    assert.equal(birdPoseAt('neutral', motion, { seconds }).wing, FLIGHT_SPREAD + BirdGait.at('fly', seconds).wing);
  }
});

test('in flight the wings open larger and the far one shows above the near one; perched they are drawn as folded', () => {
  assert.deepEqual(wingsOf(30, false), { near: 30, far: 30, scale: 1 });
  const flying = wingsOf(30, true);
  assert.ok(flying.scale > 1 && flying.far > flying.near);
});

test('perched, the pose holds its wing (a wave lifts it); hopping or flying takes the gait wing', () => {
  assert.ok(birdPoseAt('wave', undefined, { seconds: 0.2 }).wing > 60);
  assert.ok(birdPoseAt('point', undefined, { seconds: 0.2 }).wing < -90, 'a wing pointing forward');
  assert.equal(birdPoseAt('neutral', undefined, { seconds: 0.2 }).wing, 0);
  assert.ok(Math.abs(birdPoseAt('wave', 'hop', { seconds: 0.2 }).wing) <= 10);
});

// Where the wing tip goes: the wing outline turned around the shoulder (SVG rotate, positive lifts a back-pointing tip),
// then scaled as the rig draws it.
function wingTop({ turn, scale, bodyY, far }: { turn: number; scale: number; bodyY: number; far: boolean }): number {
  const radians = (turn * Math.PI) / 180;
  const offset = far ? FAR_WING : { x: 0, y: 0 };
  const ys = Silhouette.parse(BIRD.wing).points(2).map(({ x, y }) => scale * (x * Math.sin(radians) + y * Math.cos(radians)));
  return BIRD.joints.shoulder.y + offset.y + bodyY + Math.min(...ys);
}

test('the bird\'s top reach counts its raised wings in every pose and gait, and its head box (which holds the head lifted by a hop)', () => {
  const stance = new RigCatalogFromRegistry(rigRegistry).stance('bird', { animal: 'bird' })!;
  assert.deepEqual(stance.head, BIRD.headBox);
  const moments = POSES.flatMap((pose) => ([undefined, 'hop', 'fly'] as const).flatMap((motion) => SAMPLES.map((seconds) => ({ pose, motion, seconds }))));
  const wings = Math.min(...moments.map(({ pose, motion, seconds }) => {
    const { wing, bodyY } = birdPoseAt(pose, motion, { seconds });
    const { near, far, scale } = wingsOf(wing, isFlying(motion));
    return Math.min(wingTop({ turn: near, scale, bodyY, far: false }), wingTop({ turn: far, scale, bodyY, far: true }));
  }));
  const highest = Math.min(wings, BIRD.headBox.y);
  assert.ok(stance.top! <= highest, `top ${stance.top} is above the highest point ${highest}`);
  assert.ok(stance.top! >= highest - 30, `top ${stance.top} is not far above the highest point ${highest}`);
  const crest = Math.min(...BIRD.crest.flatMap((path) => Silhouette.parse(path).points(2).map(({ y }) => y)));
  assert.ok(wings < crest, `a raised wing (${wings}) reaches above the resting crest (${crest})`);
});

test('two birds with different ids beat their wings out of step at the same frame', () => {
  const wingOf = (id: string) => birdPoseAt('neutral', 'fly', { seconds: 1, ...gaitStyleOf(id, false) }).wing;
  assert.notEqual(wingOf('pipo'), wingOf('lulu'));
  assert.equal(wingOf('pipo'), wingOf('pipo'));
});

test('in gentle motion a flying bird beats half as wide', () => {
  const span = (gentle: boolean) => {
    const wings = Array.from({ length: 60 }, (_empty, index) => birdPoseAt('neutral', 'fly', { seconds: index / 30, phase: 0, gentle }).wing);
    return Math.max(...wings) - Math.min(...wings);
  };
  assert.ok(Math.abs(span(true) - span(false) / 2) < 1, `${span(true)} vs ${span(false)}`);
});

test('a bird up in the sky whose travel is flying hovers there (fly gait); a bird on the ground, or a walker aloft, does not', () => {
  assert.equal(motionOf({ aloft: true }, 'fly'), 'fly');
  assert.ok(isFlying(motionOf({ aloft: true }, BIRD.travel)), 'flying: no ground shadow');
  assert.equal(motionOf({ aloft: false }, 'fly'), undefined);
  assert.equal(motionOf({ aloft: true }, 'walk'), undefined, 'a cat placed high does not walk on air');
  assert.equal(motionOf({ aloft: true, gait: 'idle' }, 'fly'), 'idle', 'a motion the scene asks for wins');
});
