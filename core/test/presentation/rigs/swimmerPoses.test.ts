import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POSES } from '../../../src/domain/cast/PoseAndExpression.ts';
import { gaitStyleOf } from '../../../src/domain/character/gait/Gait.ts';
import { SwimGait } from '../../../src/domain/character/gait/SwimGait.ts';
import { FEET } from '../../../src/presentation/rigs/animals/animalLook.ts';
import { RigCatalogFromRegistry } from '../../../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../../src/presentation/rigs/rigRegistry.ts';
import { FISH } from '../../../src/presentation/rigs/swimmer/designs/fish.ts';
import { drawnPoints } from '../../../src/presentation/rigs/swimmer/swimmerReach.ts';
import { finInFront, swimmerPoseAt } from '../../../src/presentation/rigs/swimmer/swimmerPoses.ts';

const SAMPLES = Array.from({ length: 70 }, (_empty, index) => index / 30); // over two swim cycles
// The highest and lowest y the fish's outline reaches over these poses.
const extremes = (poses: readonly ReturnType<typeof swimmerPoseAt>[]) => poses.reduce(({ top, bottom }, pose) => {
  const ys = drawnPoints(FISH, pose).map(({ y }) => y);
  return { top: Math.min(top, ...ys), bottom: Math.max(bottom, ...ys) };
}, { top: Infinity, bottom: -Infinity });
const range = (values: readonly number[]) => Math.max(...values) - Math.min(...values);
const moments = POSES.flatMap((pose) => [false, true].flatMap((gentle) => SAMPLES.map((seconds) => swimmerPoseAt(pose, { seconds, gentle }))));

test('a fish always swims: standing idle it swims in place, its tail swaying and its body undulating', () => {
  const poses = SAMPLES.map((seconds) => swimmerPoseAt('neutral', { seconds }));
  assert.ok(range(poses.map(({ tail }) => tail)) > 20, 'the tail sways');
  assert.ok(range(poses.map(({ bodyY }) => bodyY)) > 6, 'the body undulates');
});

test('the pose holds the side fin (a wave lifts it, pointing brings it forward), the paddle on top of it', () => {
  for (const seconds of [0, 0.2, 0.5]) {
    const paddle = SwimGait.at('swim', seconds).fin;
    assert.equal(swimmerPoseAt('neutral', { seconds }).fin, paddle);
    assert.ok(swimmerPoseAt('wave', { seconds }).fin - paddle > 60);
  }
  assert.ok(finInFront(swimmerPoseAt('point', { seconds: 0 }).fin), 'pointing, the fin comes out in front of the head');
  assert.ok(finInFront(swimmerPoseAt('hands-on-mouth', { seconds: 0 }).fin));
  assert.ok(!finInFront(swimmerPoseAt('neutral', { seconds: 0 }).fin) && !finInFront(swimmerPoseAt('wave', { seconds: 0 }).fin));
});

test('in gentle motion the fish sways half as wide; two fish never sway in lockstep', () => {
  const tails = (gentle: boolean) => SAMPLES.map((seconds) => swimmerPoseAt('neutral', { seconds, gentle }).tail);
  assert.ok(range(tails(true)) <= range(tails(false)) / 2 + 1e-9);
  const tailOf = (id: string) => swimmerPoseAt('neutral', { seconds: 1, ...gaitStyleOf(id, false) }).tail;
  assert.notEqual(tailOf('nemi'), tailOf('lulu'));
});

// The ground rule: a fish has no ground. It floats above its ground point, swimming in place, so a fish on the floor
// line of an underwater scene, in a bowl or up in a stylised sky never touches the floor (and the rig draws no shadow).
test('a fish never reaches its ground line: every pose and swim moment stays at least 40 units above the feet', () => {
  const lowest = extremes(moments).bottom;
  assert.ok(lowest <= FEET.y - 40, `the fish reaches down to ${lowest}`);
});

test('the fish\'s stance: its head box and a top that counts the raised fin and the dorsal fin', () => {
  const stance = new RigCatalogFromRegistry(rigRegistry).stance('swimmer', { animal: 'fish' })!;
  assert.deepEqual(stance.head, FISH.headBox);
  const highest = extremes(moments).top;
  assert.ok(stance.top! <= highest, `top ${stance.top} is below the highest point ${highest}`);
  assert.ok(stance.top! >= highest - 20, `top ${stance.top} is far above the highest point ${highest}`);
});

test('the fish hovers: its stance ends at its lowest drawn point, well above its ground point', () => {
  const stance = new RigCatalogFromRegistry(rigRegistry).stance('swimmer', { animal: 'fish' })!;
  const lowest = extremes(moments).bottom;
  assert.ok(stance.bottom! >= lowest && stance.bottom! <= lowest + 10, `bottom ${stance.bottom}, lowest point ${lowest}`);
  assert.ok(stance.bottom! < FEET.y - 40);
});
