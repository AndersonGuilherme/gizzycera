import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POSES } from '../../../src/domain/cast/PoseAndExpression.ts';
import { FlutterGait } from '../../../src/domain/character/gait/FlutterGait.ts';
import { gaitStyleOf } from '../../../src/domain/character/gait/Gait.ts';
import { CHALK_WIDTH, FEET, motionOf } from '../../../src/presentation/rigs/animals/animalLook.ts';
import { insectLookOf } from '../../../src/presentation/rigs/insect/parameters.ts';
import { BUTTERFLY } from '../../../src/presentation/rigs/insect/designs/butterfly.ts';
import { flutterGaitOf, insectPoseAt, type InsectPose } from '../../../src/presentation/rigs/insect/insectPoses.ts';
import { drawnPoints, headPoints } from '../../../src/presentation/rigs/insect/insectReach.ts';
import { RigCatalogFromRegistry } from '../../../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../../src/presentation/rigs/rigRegistry.ts';

const SAMPLES = Array.from({ length: 100 }, (_empty, index) => index / 30); // over 3 s: a full rest cycle and six flutters
const range = (values: readonly number[]) => Math.max(...values) - Math.min(...values);
const moments = POSES.flatMap((pose) => [undefined, 'flutter' as const].flatMap((motion) => [false, true].flatMap((gentle) => (
  SAMPLES.map((seconds) => insectPoseAt(pose, motion, { seconds, gentle }))
))));
// The highest and lowest y these points reach.
const extremes = (poses: readonly InsectPose[], points: (pose: InsectPose) => readonly { y: number }[]) => poses.reduce(({ top, bottom }, pose) => (
  points(pose).reduce((sofar, { y }) => ({ top: Math.min(sofar.top, y), bottom: Math.max(sofar.bottom, y) }), { top, bottom })
), { top: Infinity, bottom: -Infinity });

test('a butterfly at rest slowly opens and closes its wings; told to flutter (travelling, in the sky) it beats them', () => {
  assert.equal(flutterGaitOf(undefined), 'idle');
  assert.equal(flutterGaitOf('idle'), 'idle');
  assert.equal(flutterGaitOf('flutter'), 'flutter');
  const opens = (motion?: 'flutter') => SAMPLES.map((seconds) => insectPoseAt('neutral', motion, { seconds }).wingOpen);
  assert.ok(range(opens()) > 0.3, 'at rest the wings open and close');
  assert.equal(insectPoseAt('neutral', 'flutter', { seconds: 0.4 }).wingOpen, FlutterGait.at('flutter', 0.4).wingOpen);
  assert.ok(range(opens('flutter')) > 0.45, 'fluttering they beat');
});

test('a butterfly up in the sky, or moved by the stage, flutters; on a floor spot it rests', () => {
  assert.equal(motionOf({ aloft: true }, 'flutter'), 'flutter');
  assert.equal(motionOf({ moving: true }, 'flutter'), 'flutter');
  assert.equal(motionOf({}, 'flutter'), undefined);
  assert.equal(motionOf({ aloft: true, gait: 'idle' }, 'flutter'), 'idle', 'a motion the scene asks for wins');
});

test('the pose holds the wing lift, the lean and the antennae; the gait opens the wings', () => {
  for (const seconds of [0, 0.2, 0.5]) {
    const resting = FlutterGait.at('idle', seconds);
    assert.deepEqual(insectPoseAt('neutral', undefined, { seconds }), { wingOpen: resting.wingOpen, wingLift: 0, bodyY: resting.bodyY, tilt: 0, antennae: 0 });
  }
  assert.ok(insectPoseAt('celebrate', undefined, { seconds: 0 }).wingLift > 20, 'a cheer raises the wings');
  assert.ok(insectPoseAt('shrug', undefined, { seconds: 0 }).wingLift < 0, 'a shrug droops them');
  assert.ok(insectPoseAt('point', undefined, { seconds: 0 }).tilt > 10, 'pointing leans toward the side it faces');
});

test('in gentle motion the wings close half as far; two butterflies never beat in lockstep', () => {
  const opens = (gentle: boolean) => SAMPLES.map((seconds) => insectPoseAt('neutral', 'flutter', { seconds, gentle }).wingOpen);
  assert.ok(range(opens(true)) <= range(opens(false)) / 2 + 0.01, 'half as far (sampled at the video frames)');
  const openOf = (id: string) => insectPoseAt('neutral', 'flutter', { seconds: 1, ...gaitStyleOf(id, false) }).wingOpen;
  assert.notEqual(openOf('nina'), openOf('lulu'));
});

// The ground rule: a butterfly has no ground. It hovers above its ground point (no shadow), so on a floor spot, on a
// flower or up in the sky it never touches the floor.
test('a butterfly never reaches its ground line: every pose and moment stays at least 40 units above the feet', () => {
  const { bottom } = extremes(moments, (pose) => drawnPoints(BUTTERFLY, pose));
  assert.ok(bottom <= FEET.y - 40, `the butterfly reaches down to ${bottom}`);
});

test('the butterfly\'s stance: its head box, and a top that counts the raised wings', () => {
  const stance = new RigCatalogFromRegistry(rigRegistry).stance('insect', { animal: 'butterfly' })!;
  assert.deepEqual(stance.head, BUTTERFLY.headBox);
  const { top } = extremes(moments, (pose) => drawnPoints(BUTTERFLY, pose));
  assert.ok(stance.top! <= top, `top ${stance.top} is below the highest point ${top}`);
  assert.ok(stance.top! >= top - 20, `top ${stance.top} is far above the highest point ${top}`);
  const [resting, raised] = (['neutral', 'celebrate'] as const).map((pose) => extremes([insectPoseAt(pose, undefined, { seconds: 0 })], (moment) => drawnPoints(BUTTERFLY, moment)));
  assert.ok(raised!.top < resting!.top - 15, `a cheer raises the wings (${raised!.top}) well above the resting butterfly (${resting!.top})`);
  assert.ok(stance.top! < raised!.top, 'the top counts the raised wings');
  const heads = extremes(moments, (pose) => headPoints(BUTTERFLY, pose));
  assert.ok(stance.top! < heads.top, 'and the antennae');
});

test('the butterfly hovers: its stance ends at its lowest drawn point, well above its ground point', () => {
  const stance = new RigCatalogFromRegistry(rigRegistry).stance('insect', { animal: 'butterfly' })!;
  const { bottom } = extremes(moments, (pose) => drawnPoints(BUTTERFLY, pose));
  assert.ok(stance.bottom! >= bottom && stance.bottom! <= bottom + 10, `bottom ${stance.bottom}, lowest point ${bottom}`);
  assert.ok(stance.bottom! < FEET.y - 40);
});

test('the butterfly\'s chalk line is finer, in proportion to its small drawing', () => {
  const look = insectLookOf({ animal: 'butterfly' });
  assert.equal(look.chalkWidth, CHALK_WIDTH * BUTTERFLY.lineScale);
  assert.ok(BUTTERFLY.lineScale >= 0.4 && BUTTERFLY.lineScale <= 0.7, `line scale ${BUTTERFLY.lineScale}`);
});
